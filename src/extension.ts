// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT license.

const impor = require("impor")(__dirname);

import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import * as constants from "./common/constants";
const arduinoContentProviderModule =
    impor("./arduino/arduinoContentProvider") as typeof import ("./arduino/arduinoContentProvider");
import { IBoard } from "./arduino/package";
import { VscodeSettings } from "./arduino/vscodeSettings";
const arduinoActivatorModule = impor("./arduinoActivator") as typeof import ("./arduinoActivator");
const arduinoContextModule = impor("./arduinoContext") as typeof import ("./arduinoContext");
const quickAccessProviderModule = impor("./arduino/projectLauncherProvider") as typeof import ("./arduino/projectLauncherProvider");
const arduinoHomePanelModule = impor("./arduino/arduinoHomePanel") as typeof import ("./arduino/arduinoHomePanel");
import {
    ARDUINO_CONFIG_FILE, ARDUINO_MANAGER_PROTOCOL, ARDUINO_MODE, BOARD_CONFIG_URI, BOARD_MANAGER_URI, EXAMPLES_URI,
    LIBRARY_MANAGER_URI,
} from "./common/constants";
import { validateArduinoPath } from "./common/platform";
import * as util from "./common/util";
import { ArduinoWorkspace } from "./common/workspace";
const arduinoDebugConfigurationProviderModule = impor("./debug/configurationProvider") as typeof import ("./debug/configurationProvider");
import { DeviceContext } from "./deviceContext";
import { setExtensionContext } from "./extensionInfo";
const completionProviderModule = impor("./langService/completionProvider") as typeof import ("./langService/completionProvider");
import { BuildMode } from "./arduino/arduino";
import { checkForCliUpdate } from "./arduino/cliDownloader";
import { isOfficialVSCode } from "./arduino/cppSupport";
import { getEnvironmentStatus, promptSetupEnvironment, setupEnvironment } from "./arduino/environmentSetup";
import { recommendCppTools, recommendKablix } from "./arduino/extensionRecommendation";
import { getUserPortNames, resolvePortName, setUserPortName } from "./arduino/portIdentification";
import { PortStatusBar } from "./arduino/portStatusBar";
import { applyArduinoTheme } from "./arduino/themeManager";
import { selectSerialPort } from "./arduino/uploadPort";
import { arduinoChannel } from "./common/outputChannel";
import { listSerialPorts } from "./common/portList";
import * as Logger from "./logger/logger";
const usbDetectorModule = impor("./serialmonitor/usbDetector") as typeof import ("./serialmonitor/usbDetector");
const signalerModule = impor("./signaler/signaler") as typeof import ("./signaler/signaler");
// Journal des actions de la session (24 h max, joint au rapport sur demande) : chaque commande passe par commande().
import { commande, initialiserSuivi } from "./signaler/suivi";

type ArduinoContentProviderInstance = InstanceType<typeof arduinoContentProviderModule.ArduinoContentProvider>;

// Conserve hors de activate() pour que deactivate() puisse fermer le serveur
// HTTP local : tant qu'il ecoute, l'hote d'extensions ne se termine jamais et
// VS Code finit par l'abattre (abort(), code 134).
let activeArduinoManagerProvider: ArduinoContentProviderInstance | undefined;

// Minuteurs de demarrage differe, annulables a la desactivation.
const pendingTimers = new Set<NodeJS.Timeout>();

const TELEPLOT_EXTENSION_ID = "alexnesnes.teleplot";
const TELEPLOT_START_COMMAND = "teleplot.start";
const TELEPLOT_MARKETPLACE_URL =
    "https://marketplace.visualstudio.com/items?itemName=alexnesnes.teleplot";

export async function activate(context: vscode.ExtensionContext) {
    setExtensionContext(context);
    initialiserSuivi(context);
    Logger.configure(context);
    const pendingBoardSelectionKey = "arduino.pendingBoardSelectionPath";
    const showHomeOnActivateKey = "arduino.showHomeOnActivate";
    const vscodeSettings = VscodeSettings.getInstance();
    const shouldShowHomeOnActivate = !!context.globalState.get<boolean>(showHomeOnActivateKey);

    const getErrorMessage = (error: any): string => {
        if (error instanceof Error && error.message) {
            return error.message;
        }

        return `${error}`;
    };
    const isTeleplotReady = async (): Promise<boolean> => {
        const teleplotExtension = vscode.extensions.getExtension(TELEPLOT_EXTENSION_ID);
        if (!teleplotExtension) {
            return false;
        }
        if (!teleplotExtension.isActive) {
            try {
                await teleplotExtension.activate();
            } catch {
            }
        }
        const commands = await vscode.commands.getCommands(true);
        return commands.includes(TELEPLOT_START_COMMAND);
    };
    const ensureTeleplotReady = async (): Promise<boolean> => {
        if (await isTeleplotReady()) {
            return true;
        }

        // Teleplot n'est publié que sur la place de marché Microsoft : hors VS Code
        // officiel, `installExtension` ne peut pas le récupérer. On dirige alors vers
        // le téléchargement manuel du .vsix plutôt que de laisser échouer en silence.
        if (!isOfficialVSCode()) {
            const openPage = vscode.l10n.t("Open the download page");
            const choice = await vscode.window.showWarningMessage(
                vscode.l10n.t("The serial tracer needs the \"Teleplot\" extension, which is only published on the Microsoft marketplace and cannot be installed automatically here. Download its VSIX and install it with \"Install from VSIX...\"."),
                { modal: true },
                openPage,
            );
            if (choice === openPage) {
                await vscode.env.openExternal(vscode.Uri.parse(TELEPLOT_MARKETPLACE_URL));
            }
            return false;
        }

        const installButton = vscode.l10n.t("Install Teleplot");
        const installChoice = await vscode.window.showInformationMessage(
            vscode.l10n.t("Teleplot is required to use the serial tracer. Do you want to install it now?"),
            { modal: true },
            installButton,
        );
        if (installChoice !== installButton) {
            return false;
        }

        try {
            await vscode.commands.executeCommand("workbench.extensions.installExtension", TELEPLOT_EXTENSION_ID);
        } catch (error) {
            vscode.window.showErrorMessage(vscode.l10n.t("Teleplot installation failed: {0}", getErrorMessage(error)));
            return false;
        }

        if (await isTeleplotReady()) {
            return true;
        }

        const reloadButton = vscode.l10n.t("Reload Window");
        const reloadChoice = await vscode.window.showInformationMessage(
            vscode.l10n.t("Teleplot was installed. Reload the window to finish activating it."),
            reloadButton,
        );
        if (reloadChoice === reloadButton) {
            await vscode.commands.executeCommand("workbench.action.reloadWindow");
        }

        return false;
    };
    const openSerialTracer = async () => {
        if (!await ensureTeleplotReady()) {
            return;
        }
        try {
            const mode = vscodeSettings.teleplotOpenMode;
            await vscode.commands.executeCommand(TELEPLOT_START_COMMAND);
            if (mode === "splitRight") {
                await vscode.commands.executeCommand("workbench.action.moveEditorToRightGroup");
            } else if (mode === "newPanel") {
                await vscode.commands.executeCommand("workbench.action.moveEditorToBelowGroup");
            }
            // "newTab" = comportement par défaut de Teleplot, pas de repositionnement
        } catch (error) {
            vscode.window.showErrorMessage(vscode.l10n.t("Unable to open Teleplot: {0}", getErrorMessage(error)));
        }
    };
    const applyConfiguredArduinoTheme = async () => {
        // Réglage arduino.autoApplyTheme décoché : on ne touche pas au thème de l'utilisateur
        if (!vscodeSettings.autoApplyTheme) {
            return;
        }
        await applyArduinoTheme(context, vscodeSettings.arduinoTheme);
    };

    // Show a warning message if the working file is not under the workspace folder.
    // People should know the extension might not work appropriately, they should look for the doc to get started.
    const openEditor = vscode.window.activeTextEditor;
    if (openEditor && util.isSketchFileName(openEditor.document.fileName)) {
        const workingFile = path.normalize(openEditor.document.fileName);
        const workspaceFolder = (vscode.workspace && ArduinoWorkspace.rootPath) || "";
        if (!workspaceFolder || workingFile.indexOf(path.normalize(workspaceFolder)) < 0) {
            vscode.window.showWarningMessage(vscode.l10n.t("The open file \"{0}\" is not inside the workspace folder, the arduino extension might not work properly.", workingFile));
        }
        await applyConfiguredArduinoTheme();
    }
    const deviceContext = DeviceContext.getInstance();
    deviceContext.extensionPath = context.extensionPath;
    context.subscriptions.push(deviceContext);

    // Pass extension path to the activator for CLI auto-download
    arduinoActivatorModule.default.setExtensionPath(context.extensionPath);

    const quickAccessTreeView = vscode.window.createTreeView(
        "arduinoProjectWelcome",
        { treeDataProvider: new quickAccessProviderModule.QuickAccessProvider() },
    );
    context.subscriptions.push(quickAccessTreeView);

    let arduinoManagerProvider: ArduinoContentProviderInstance | undefined;
    let arduinoManagerProviderPromise: Promise<ArduinoContentProviderInstance> | undefined;

    const ensureArduinoManagerProvider = async (): Promise<ArduinoContentProviderInstance> => {
        if (arduinoManagerProvider) {
            return arduinoManagerProvider;
        }

        if (!arduinoManagerProviderPromise) {
            arduinoManagerProviderPromise = (async () => {
                const provider = new arduinoContentProviderModule.ArduinoContentProvider(context.extensionPath);
                await provider.initialize();
                context.subscriptions.push(vscode.workspace.registerTextDocumentContentProvider(ARDUINO_MANAGER_PROTOCOL, provider));
                arduinoManagerProvider = provider;
                activeArduinoManagerProvider = provider;
                return provider;
            })().catch((error) => {
                arduinoManagerProviderPromise = undefined;
                Logger.traceError("initializeHomePanelError", error);
                throw error;
            });
        }

        return arduinoManagerProviderPromise;
    };

    const safeOpenHomePanel = async (view?: string) => {
        try {
            const provider = await ensureArduinoManagerProvider();
            arduinoHomePanelModule.ArduinoHomePanel.createOrShow(
                context.extensionUri,
                provider.serverUrl,
                provider.authToken,
                view,
            );
        } catch (error) {
            vscode.window.showErrorMessage(vscode.l10n.t("Unable to open Arduino home: {0}", getErrorMessage(error)));
        }
    };

    const updateHomePanelView = async (uri: vscode.Uri) => {
        try {
            const provider = await ensureArduinoManagerProvider();
            provider.update(uri);
        } catch {
        }
    };

    const revealHomeFromActivityBar = async () => {
        await vscode.commands.executeCommand("workbench.view.explorer");
        await safeOpenHomePanel();
    };

    const openPrimarySketch = async (): Promise<boolean> => {
        const inoFiles = await vscode.workspace.findFiles("**/*.{ino,pde}", undefined, 1);
        if (!inoFiles.length) {
            return false;
        }

        await vscode.commands.executeCommand("setContext", "arduino.hasProject", true);
        await vscode.commands.executeCommand("vscode.open", inoFiles[0], vscode.ViewColumn.Two);
        return true;
    };

    const showStartupHomeLayout = async () => {
        await vscode.commands.executeCommand("workbench.view.explorer");
        await vscode.commands.executeCommand("workbench.action.closeAllEditors");
        await vscode.commands.executeCommand("vscode.setEditorLayout", {
            orientation: 0,
            groups: [{ size: 0.38 }, { size: 0.62 }],
        });
        await safeOpenHomePanel();
        await openPrimarySketch();
    };

    const runPendingBoardSelection = async () => {
        const pendingBoardSelectionPath = context.globalState.get<string>(pendingBoardSelectionKey);
        if (!pendingBoardSelectionPath || !ArduinoWorkspace.rootPath) {
            return;
        }
        if (path.resolve(pendingBoardSelectionPath) !== path.resolve(ArduinoWorkspace.rootPath)) {
            return;
        }
        if (!arduinoContextModule.default.initialized) {
            await arduinoActivatorModule.default.activate();
        }
        if (!deviceContext.board) {
            await arduinoContextModule.default.boardManager.changeBoardType();
        }
        await context.globalState.update(pendingBoardSelectionKey, undefined);
    };

    const commandExecution = async (command: string, commandBody: (...args: any[]) => any, args: any, getUserData?: () => any) => {
        try {
            let result = commandBody(...args);
            if (result) {
                result = await Promise.resolve(result);
            }
        } catch (error) {
            // Notifier l'utilisateur : une commande qui échoue en silence semble "ne rien faire"
            Logger.notifyUserError("executeCommandError", error, `${command}: ${error.message || error}`);
        }
    };
    const registerArduinoCommand = (command: string, commandBody: (...args: any[]) => any, getUserData?: () => any): number => {
        return context.subscriptions.push(commande(command, async (...args: any[]) => {
            if (!arduinoContextModule.default.initialized) {
                await arduinoActivatorModule.default.activate();
            }

            const arduinoPath = arduinoContextModule.default.arduinoApp.settings.arduinoPath;
            const commandPath = arduinoContextModule.default.arduinoApp.settings.commandPath;
            // Sans CLI utilisable, l'ancien code ouvrait d'office les paramètres : l'utilisateur
            // se retrouvait devant un champ à remplir sans savoir quoi y mettre. On propose
            // d'abord l'installation automatique, le réglage manuel restant accessible.
            if (!arduinoPath || !validateArduinoPath(arduinoPath)) {
                Logger.traceError("InvalidArduinoPath", new Error(constants.messages.INVALID_ARDUINO_PATH));
                const installAction = vscode.l10n.t("Install");
                const settingsAction = vscode.l10n.t("Configure manually");
                const choice = await vscode.window.showWarningMessage(
                    vscode.l10n.t("Arduino CLI not found: it is needed to compile and upload. Install everything now?"),
                    installAction,
                    settingsAction,
                );
                if (choice === installAction) {
                    await runEnvironmentSetup();
                    // Le parcours d'installation recharge les réglages : réessayer la commande
                    // évite d'obliger l'utilisateur à recliquer sur « Vérifier ».
                    const newPath = arduinoContextModule.default.arduinoApp.settings.arduinoPath;
                    if (newPath && validateArduinoPath(newPath)) {
                        await commandExecution(command, commandBody, args, getUserData);
                    }
                } else if (choice === settingsAction) {
                    vscode.commands.executeCommand("workbench.action.openGlobalSettings");
                }
            } else if (!commandPath || !util.fileExistsSync(commandPath)) {
                Logger.notifyUserError("InvalidCommandPath", new Error(constants.messages.INVALID_COMMAND_PATH + commandPath));
            } else {
                await commandExecution(command, commandBody, args, getUserData);
            }
        }));
    };

    const registerNonArduinoCommand = (command: string, commandBody: (...args: any[]) => any, getUserData?: () => any): number => {
        return context.subscriptions.push(commande(command, async (...args: any[]) => {
            await commandExecution(command, commandBody, args, getUserData);
        }));
    };

    context.subscriptions.push(commande("arduino.initialize", async () => {
        const projectFolder = await deviceContext.initialize();
        if (!projectFolder) {
            return;
        }
        // Open the project folder in the current window (this reloads the window)
        await context.globalState.update(showHomeOnActivateKey, true);
        await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(projectFolder), false);
    }));
    context.subscriptions.push(commande("arduino.openProjectFolder", async () => {
        await applyConfiguredArduinoTheme();
        const folderPath = await deviceContext.openProjectFolder();
        if (!folderPath) {
            return;
        }
        // Open the project folder in the current window
        await context.globalState.update(showHomeOnActivateKey, true);
        await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(folderPath), false);
    }));

    // Pas de garde « building » ici : build() interrompt une analyse de fond pour
    // passer devant, et signale une autre compilation en cours au lieu de se taire.
    registerArduinoCommand("arduino.verify", async () => {
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Window,
            title: vscode.l10n.t("Arduino: Verifying..."),
        }, async () => {
            await arduinoContextModule.default.arduinoApp.build(BuildMode.Verify);
        });
    }, () => {
        return {
            board: (arduinoContextModule.default.boardManager.currentBoard === null) ? null :
                arduinoContextModule.default.boardManager.currentBoard.name,
        };
    });

    // Les téléversements affichent leur propre notification annulable (ArduinoApp._build),
    // ouverte seulement une fois le port contrôlé.
    registerArduinoCommand("arduino.upload", async () => {
        await arduinoContextModule.default.arduinoApp.build(BuildMode.Upload);
    }, () => {
        return { board: arduinoContextModule.default.boardManager.currentBoard.name };
    });

    registerArduinoCommand("arduino.cliUpload", async () => {
        await arduinoContextModule.default.arduinoApp.build(BuildMode.CliUpload);
    }, () => {
        return { board: arduinoContextModule.default.boardManager.currentBoard.name };
    });

    registerArduinoCommand("arduino.selectSketch", async () => {
        const sketchFileName = deviceContext.sketch;

        // Include any ino, cpp, or c files under the workspace folder
        const includePattern = "**/*.{ino,cpp,c}";

        // The sketchbook folder may contain hardware & library folders, any sketches under these paths
        // should be excluded
        const sketchbookPath = arduinoContextModule.default.arduinoApp.settings.sketchbookPath;
        const excludePatterns = [
            path.relative(ArduinoWorkspace.rootPath, sketchbookPath + "/hardware/**"),
            path.relative(ArduinoWorkspace.rootPath, sketchbookPath + "/libraries/**")];

        // If an output path is specified, it should be excluded as well
        if (deviceContext.output) {
            const outputPath = path.relative(ArduinoWorkspace.rootPath,
                path.resolve(ArduinoWorkspace.rootPath, deviceContext.output));
            excludePatterns.push(`${outputPath}/**`);
        }
        const excludePattern = `{${excludePatterns.map((p) => p.replace(/\\/g, "/")).join(",")}}`;

        const fileUris = await vscode.workspace.findFiles(includePattern, excludePattern);
        const newSketchFileName = await vscode.window.showQuickPick(fileUris.map((fileUri) =>
            ({
                label: path.relative(ArduinoWorkspace.rootPath, fileUri.fsPath),
                description: fileUri.fsPath,
            })),
            { placeHolder: sketchFileName, matchOnDescription: true });

        if (!newSketchFileName) {
            return;
        }

        deviceContext.sketch = newSketchFileName.label;
        deviceContext.showStatusBar();
    });

    registerArduinoCommand("arduino.uploadUsingProgrammer", async () => {
        await arduinoContextModule.default.arduinoApp.build(BuildMode.UploadProgrammer);
    }, () => {
        return { board: arduinoContextModule.default.boardManager.currentBoard.name };
    });

    registerArduinoCommand("arduino.cliUploadUsingProgrammer", async () => {
        await arduinoContextModule.default.arduinoApp.build(BuildMode.CliUploadProgrammer);
    }, () => {
        return { board: arduinoContextModule.default.boardManager.currentBoard.name };
    });

    registerArduinoCommand("arduino.rebuildIntelliSenseConfig", async () => {
        if (!arduinoContextModule.default.arduinoApp.building) {
            // Commande appelée aussi par d'autres extensions (Kablix au changement de
            // carte) : on l'écrit dans la sortie, une compilation surprise s'y explique.
            arduinoChannel.info(vscode.l10n.t("IntelliSense rebuild requested (command arduino.rebuildIntelliSenseConfig)."));
            // Reconstruction demandee a la main : on force la compilation propre, sinon
            // le cache de construction prive cocopa de toute ligne de compilateur et la
            // configuration existante reste figee (bibliotheques ajoutees non prises en
            // compte). L'analyse de fond, elle, continue de profiter du cache.
            const ok = await vscode.window.withProgress({
                location: vscode.ProgressLocation.Window,
                title: vscode.l10n.t("Arduino: Rebuilding IS Configuration..."),
            }, async () => {
                return await arduinoContextModule.default.arduinoApp.build(BuildMode.Analyze, undefined, true);
            });
            // Le mode Analyze est silencieux par construction : sans ce retour, un echec
            // de prerequis (carte non selectionnee, sketch introuvable) ne se voit nulle part.
            // Interrompue par une vérification ou un téléversement : pas un échec.
            if (!ok && !arduinoContextModule.default.arduinoApp.lastAnalysisInterrupted) {
                vscode.window.showWarningMessage(vscode.l10n.t(
                    "Unable to rebuild the IntelliSense configuration. Check that a board is selected and that the sketch is valid, then see the Arduino output for details."));
            }
        }
    }, () => {
        return { board: arduinoContextModule.default.boardManager.currentBoard.name };
    });

    registerArduinoCommand("arduino.selectProgrammer", async () => {
        // Note: this guard does not prevent building while setting the
        // programmer. But when looking at the code of selectProgrammer
        // it seems not to be possible to trigger building while setting
        // the programmer. If the timed IntelliSense analysis is triggered
        // this is not a problem, since it doesn't use the programmer.
        if (!arduinoContextModule.default.arduinoApp.building) {
            try {
                await arduinoContextModule.default.arduinoApp.programmerManager.selectProgrammer();
            } catch (ex) {
            }
        }
    }, () => {
        return {
            board: (arduinoContextModule.default.boardManager.currentBoard === null) ? null :
                arduinoContextModule.default.boardManager.currentBoard.name,
        };
    });

    registerArduinoCommand("arduino.openExample", (path) => arduinoContextModule.default.arduinoApp.openExample(path));
    registerArduinoCommand("arduino.loadPackages", async () => await arduinoContextModule.default.boardManager.loadPackages(true));
    registerArduinoCommand("arduino.installBoard", async (packageName, arch, version: string = "") => {
        let installed = false;
        const installedBoards = arduinoContextModule.default.boardManager.installedBoards;
        installedBoards.forEach((board: IBoard, key: string) => {
            let _packageName: string;
            if (board.platform.package && board.platform.package.name) {
                _packageName = board.platform.package.name;
            } else {
                _packageName = board.platform.packageName;
            }

            if (packageName === _packageName &&
                arch === board.platform.architecture &&
                (!version || version === board.platform.installedVersion)) {
                installed = true;
            }
        });

        if (!installed) {
            await arduinoContextModule.default.boardManager.loadPackages(true);
            await arduinoContextModule.default.arduinoApp.installBoard(packageName, arch, version);
        }
        return;
    });

    // Installe tout ce qu'il faut pour programmer une carte AVR : arduino-cli, index des
    // paquets, cœur arduino:avr (avr-gcc + avrdude), extension C/C++ pour l'IntelliSense.
    // Volontairement hors de registerArduinoCommand : celui-ci exige un CLI valide, ce que
    // cette commande a précisément pour rôle de fournir.
    const runEnvironmentSetup = async (): Promise<void> => {
        if (!arduinoContextModule.default.initialized) {
            try {
                await arduinoActivatorModule.default.activate();
            } catch {
                // Activation partielle possible sans CLI : le parcours reste utile
            }
        }
        const settings = arduinoContextModule.default.initialized
            ? arduinoContextModule.default.arduinoApp.settings
            : undefined;
        const result = await setupEnvironment(
            context.extensionPath,
            () => (settings ? settings.commandPath : ""),
            () => (arduinoContextModule.default.initialized
                ? arduinoContextModule.default.arduinoApp.getAdditionalUrlsArgs()
                : []),
        );
        if (result.cliInstalled || result.coreInstalled || result.builtInInstalled) {
            await arduinoActivatorModule.default.reloadAfterEnvironmentChange();
        }
        // Régénérer la configuration IntelliSense : sans cœur installé, les chemins d'en-têtes
        // étaient introuvables, donc le c_cpp_properties.json généré (s'il l'était) était vide.
        // Idem après l'installation des bibliothèques de base : Servo.h et consœurs viennent
        // de débarquer dans le carnet, les chemins d'inclusion doivent les refléter.
        if (result.coreInstalled || result.builtInInstalled) {
            try {
                await vscode.commands.executeCommand("arduino.rebuildIntelliSenseConfig");
            } catch {
                // Pas de croquis ouvert ou IntelliSense désactivé : sans conséquence
            }
        }
    };
    registerNonArduinoCommand("arduino.setupEnvironment", runEnvironmentSetup);

    // Relance la résolution des chemins sans rien installer. Utile quand l'arduino-cli a bougé
    // hors de l'extension (installation manuelle, déplacement, réglage corrigé) : les chemins
    // sont résolus à l'activation, donc seul un rechargement de fenêtre les rafraîchissait.
    registerNonArduinoCommand("arduino.reloadEnvironment", async () => {
        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t("Arduino environment"),
            cancellable: false,
        }, async (progress) => {
            progress.report({ message: vscode.l10n.t("Detecting the Arduino CLI again...") });
            // Sans CLI, le rechargement échoue sur les mises à jour d'index et relance l'erreur :
            // le bilan ci-dessous ne serait jamais atteint, et l'utilisateur ne verrait que
            // « Échec de l'Arduino CLI » sans la proposition d'installer.
            try {
                if (!arduinoContextModule.default.initialized) {
                    // Activation jamais aboutie (CLI absent au démarrage) : la refaire est la seule
                    // façon de reconstruire les réglages, reloadAfterEnvironmentChange n'ayant alors
                    // aucun objet à recharger.
                    await arduinoActivatorModule.default.activate();
                } else {
                    await arduinoActivatorModule.default.reloadAfterEnvironmentChange();
                }
            } catch {
                // Le bilan dira si un CLI a été trouvé : c'est la seule chose qui compte ici
            }
        });

        const settings = arduinoContextModule.default.initialized
            ? arduinoContextModule.default.arduinoApp.settings
            : undefined;
        const commandPath = settings ? settings.commandPath : "";
        if (commandPath && util.fileExistsSync(commandPath)) {
            vscode.window.showInformationMessage(vscode.l10n.t("Arduino CLI found: {0}", commandPath));
        } else {
            const installAction = vscode.l10n.t("Install");
            const choice = await vscode.window.showWarningMessage(
                vscode.l10n.t("Arduino CLI still not found. Install it now?"),
                installAction,
            );
            if (choice === installAction) {
                await runEnvironmentSetup();
            }
        }
    });

    context.subscriptions.push(commande("arduino.openSerialTracer", openSerialTracer));
    context.subscriptions.push(commande("arduino.openSerialMonitor", async () => {
        try {
            await vscode.commands.executeCommand("vscode-serial-monitor.monitor0.focus");
        } catch {
            vscode.window.showWarningMessage(
                vscode.l10n.t(
                    "The built-in VS Code serial monitor is not available. Install the \"Serial Monitor\" extension or use the built-in terminal.",
                ),
            );
        }
    }));
    registerNonArduinoCommand("arduino.selectSerialPort", async () => {
        await selectSerialPort();
    });

    // Renommage d'un port : les cartes a pont serie generique (CH340, CP2102...)
    // ne portent aucun identifiant propre, aucun outil ne peut donc deviner leur
    // modele. Le nom saisi ici est memorise par port dans les reglages globaux.
    registerNonArduinoCommand("arduino.renamePort", async () => {
        const ports = await listSerialPorts();
        if (!ports.length) {
            vscode.window.showInformationMessage(vscode.l10n.t("No serial port is available."));
            return;
        }
        const userNames = getUserPortNames();
        const chosen = await vscode.window.showQuickPick(
            ports.map((p) => {
                const resolved = resolvePortName(p.port, {
                    manufacturer: p.desc,
                    pid: p.productId,
                    vid: p.vendorId,
                }, "", userNames);
                return { label: p.port, description: resolved.label };
            }).sort((a, b) => a.label < b.label ? -1 : a.label > b.label ? 1 : 0),
            { placeHolder: vscode.l10n.t("Select the port to rename") },
        );
        if (!chosen) {
            return;
        }
        const newName = await vscode.window.showInputBox({
            placeHolder: vscode.l10n.t("For example: Joy-IT ARD-One-C"),
            prompt: vscode.l10n.t("Name to display for {0} (leave empty to restore automatic detection)", chosen.label),
            value: userNames[chosen.label] || "",
        });
        // showInputBox renvoie undefined si l'utilisateur annule : ne rien faire.
        // Une chaine vide, elle, demande explicitement le retour a la detection.
        if (newName === undefined) {
            return;
        }
        await setUserPortName(chosen.label, newName);
        arduinoHomePanelModule.ArduinoHomePanel.refreshConnectedBoards();
    });

    registerArduinoCommand("arduino.changeBoardType", async () => {
        try {
            await arduinoContextModule.default.boardManager.changeBoardType();
        } catch (exception) {
            Logger.error(exception.message);
        }
        await updateHomePanelView(LIBRARY_MANAGER_URI);
        await updateHomePanelView(EXAMPLES_URI);
    }, () => {
        return { board: arduinoContextModule.default.boardManager.currentBoard.name };
    });
    registerArduinoCommand("arduino.reloadExample", async () => {
        await updateHomePanelView(EXAMPLES_URI);
    }, () => {
        return {
            board: (arduinoContextModule.default.boardManager.currentBoard === null) ? null :
                arduinoContextModule.default.boardManager.currentBoard.name,
        };
    });

    const completionProvider = new completionProviderModule.CompletionProvider();
    // Le disposable d'enregistrement ne libère pas l'instance : son watcher doit l'être explicitement
    context.subscriptions.push(completionProvider);
    context.subscriptions.push(vscode.languages.registerCompletionItemProvider(ARDUINO_MODE, completionProvider, "<", '"', "."));
    context.subscriptions.push(vscode.debug.registerDebugConfigurationProvider("arduino", new
        arduinoDebugConfigurationProviderModule.ArduinoDebugConfigurationProvider()));

    if (ArduinoWorkspace.rootPath && (
        util.fileExistsSync(path.join(ArduinoWorkspace.rootPath, ARDUINO_CONFIG_FILE))
        || (openEditor && util.isSketchFileName(openEditor.document.fileName)))) {
        (async () => {
            await applyConfiguredArduinoTheme();
            if (!arduinoContextModule.default.initialized) {
                await arduinoActivatorModule.default.activate();
            }

            vscode.commands.executeCommand("setContext", "vscode-arduino:showExampleExplorer", true);
            await runPendingBoardSelection();
        })().catch((error) => {
            Logger.notifyUserError("activationError", error);
        });
    }
    context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(async () => {
        const activeEditor = vscode.window.activeTextEditor;
        if (activeEditor && ((path.basename(activeEditor.document.fileName) === path.basename(ARDUINO_CONFIG_FILE)
            && path.basename(path.dirname(activeEditor.document.fileName)) === ".vscode")
            || util.isSketchFileName(activeEditor.document.fileName)
        )) {
            await applyConfiguredArduinoTheme();
            if (!arduinoContextModule.default.initialized) {
                await arduinoActivatorModule.default.activate();
            }
            vscode.commands.executeCommand("setContext", "vscode-arduino:showExampleExplorer", true);
        }
    }));

    // Renommage .pde -> .ino, uniquement à la demande : les .pde sont pris en charge tels quels.
    // Argument : fichier cliqué dans l'explorateur ; sinon, éditeur actif.
    registerNonArduinoCommand("arduino.renameSketchToIno", async (resource?: vscode.Uri) => {
        const source = resource instanceof vscode.Uri ? resource : vscode.window.activeTextEditor?.document.uri;
        if (!source || source.scheme !== "file" || !/\.pde$/i.test(source.fsPath)) {
            vscode.window.showWarningMessage(vscode.l10n.t("Select a .pde sketch to rename."));
            return;
        }
        const target = vscode.Uri.file(source.fsPath.replace(/\.pde$/i, ".ino"));
        if (fs.existsSync(target.fsPath)) {
            vscode.window.showErrorMessage(vscode.l10n.t("Cannot rename: {0} already exists.", path.basename(target.fsPath)));
            return;
        }
        // WorkspaceEdit : VS Code garde les éditeurs ouverts (même non enregistrés) et permet l'annulation.
        const edit = new vscode.WorkspaceEdit();
        edit.renameFile(source, target, { overwrite: false });
        if (!await vscode.workspace.applyEdit(edit)) {
            vscode.window.showErrorMessage(vscode.l10n.t("Cannot rename {0}.", path.basename(source.fsPath)));
            return;
        }
        // arduino.yaml désignait ce .pde comme croquis principal : on suit le renommage.
        const root = ArduinoWorkspace.rootPath;
        const sketch = deviceContext.sketch;
        if (root && sketch && path.resolve(root, sketch).toLowerCase() === source.fsPath.toLowerCase()) {
            deviceContext.sketch = sketch.replace(/\.pde$/i, ".ino");
        }
    });
    Logger.traceInfo("end-activate-extension");

    context.subscriptions.push(commande("arduino.showBoardManager", async () => {
        if (!arduinoContextModule.default.initialized) {
            await arduinoActivatorModule.default.activate();
        }
        await safeOpenHomePanel("boardmanager");
    }));
    context.subscriptions.push(commande("arduino.showLibraryManager", async () => {
        if (!arduinoContextModule.default.initialized) {
            await arduinoActivatorModule.default.activate();
        }
        await safeOpenHomePanel("librarymanager");
    }));
    context.subscriptions.push(commande("arduino.showBoardConfig", async () => {
        if (!arduinoContextModule.default.initialized) {
            await arduinoActivatorModule.default.activate();
        }
        await safeOpenHomePanel("boardConfig");
    }));
    context.subscriptions.push(commande("arduino.showExamples", async (forceRefresh: boolean = false) => {
        vscode.commands.executeCommand("setContext", "vscode-arduino:showExampleExplorer", true);
        if (!arduinoContextModule.default.initialized) {
            await arduinoActivatorModule.default.activate();
        }
        if (forceRefresh) {
            await vscode.commands.executeCommand("arduino.reloadExample");
        }
        await safeOpenHomePanel("examples");
    }));
    context.subscriptions.push(commande("arduino.showHome", async () => {
        await safeOpenHomePanel();
    }));
    context.subscriptions.push(commande("arduino.reportProblem", () => signalerModule.SignalerPanel.show(context)));

    context.subscriptions.push(quickAccessTreeView.onDidChangeVisibility((e) => {
        if (e.visible) {
            void revealHomeFromActivityBar();
        }
    }));

    if (shouldShowHomeOnActivate) {
        await context.globalState.update(showHomeOnActivateKey, undefined);
        await showStartupHomeLayout();
    } else if (quickAccessTreeView.visible) {
        await revealHomeFromActivityBar();
    }

    // Les demarrages differes sont enregistres pour etre annules a la
    // desactivation : un minuteur encore arme empeche l'hote d'extensions de se
    // terminer et VS Code l'abat (abort(), code 134).
    const deferred = (delay: number, action: () => void) => {
        const timer = setTimeout(() => {
            pendingTimers.delete(timer);
            action();
        }, delay);
        pendingTimers.add(timer);
        context.subscriptions.push({
            dispose: () => {
                clearTimeout(timer);
                pendingTimers.delete(timer);
            },
        });
    };

    deferred(200, () => {
        // delay to detect usb
        usbDetectorModule.UsbDetector.getInstance().initialize(context.extensionPath);
        usbDetectorModule.UsbDetector.getInstance().startListening()
            .catch((error) => Logger.traceError("startUsbDetectorError", error));
    });

    // Silently check for Arduino CLI updates (downloaded CLIs only).
    // Réglage lu au moment de l'appel : le coupler à l'activation ignorerait un changement fait pendant le délai.
    deferred(5000, () => {
        if (!VscodeSettings.getInstance().checkCliUpdate) {
            return;
        }
        checkForCliUpdate(context.extensionPath).catch(() => { /* ignore */ });
    });

    // Recommend Kablix on first launch and after each update (non blocking)
    deferred(8000, () => {
        recommendKablix(context).catch((error) => Logger.traceError("recommendKablixError", error));
    });

    // Environnement incomplet (machine sans Arduino IDE ni arduino-cli, ou CLI sans cœur
    // installé) : une seule notification propose le parcours complet. Hors du chemin critique
    // d'activation — attendre un clic pendant activate() ferait annuler l'activation.
    deferred(12000, () => {
        (async () => {
            const settings = arduinoContextModule.default.initialized
                ? arduinoContextModule.default.arduinoApp.settings
                : undefined;
            const status = await getEnvironmentStatus(
                settings ? settings.commandPath : "",
                settings ? settings.packagePath : "",
                context.extensionPath,
            );
            if (await promptSetupEnvironment(context, status)) {
                await runEnvironmentSetup();
                return;
            }
            // Environnement complet : reste seulement à proposer C/C++ pour l'IntelliSense.
            if (status.hasCli && status.hasCore) {
                await recommendCppTools(context);
            }
        })().catch((error) => Logger.traceError("setupEnvironmentError", error));
    });
}

export async function deactivate() {
    // Chaque etape est isolee : une exception ici laisserait des ressources
    // vivantes et l'hote d'extensions serait tue au lieu de se terminer.
    for (const timer of pendingTimers) {
        clearTimeout(timer);
    }
    pendingTimers.clear();

    try {
        usbDetectorModule.UsbDetector.getInstance().stopListening();
    } catch (error) {
        Logger.traceError("deactivateStopUsbDetector", error);
    }

    try {
        arduinoHomePanelModule.ArduinoHomePanel.disposeCurrent();
    } catch (error) {
        Logger.traceError("deactivateDisposeHomePanel", error);
    }

    try {
        PortStatusBar.disposeCurrent();
    } catch (error) {
        Logger.traceError("deactivateDisposePortStatusBar", error);
    }

    // Le serveur HTTP local doit etre ferme explicitement, sinon son `listen`
    // maintient l'hote en vie au-dela du delai d'arret accorde par VS Code.
    try {
        if (activeArduinoManagerProvider) {
            await activeArduinoManagerProvider.dispose();
            activeArduinoManagerProvider = undefined;
        }
    } catch (error) {
        Logger.traceError("deactivateDisposeContentProvider", error);
    }

    Logger.traceInfo("deactivate-extension");
}
