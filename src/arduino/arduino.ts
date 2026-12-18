// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT license.

import * as fs from "fs";
import * as glob from "glob";
import * as os from "os";
import * as path from "path";
import * as vscode from "vscode";

import * as constants from "../common/constants";
import * as util from "../common/util";
import * as logger from "../logger/logger";

import { DeviceContext } from "../deviceContext";
import {
    BIBLIOTHEQUES_DE_BASE,
    candidatEvident,
    chercherBibliotheques,
    enTeteManquant,
    fourniParLaBase,
    ICandidat,
    installerBibliotheque,
} from "./arduinoLibs";
import { IArduinoSettings } from "./arduinoSettings";
import { BoardManager } from "./boardManager";
import { readSketchCompileCommand } from "./compilerCommandParser";
import { CppEngine, ESP32_CORE_BUILD_DEFINE, getCppEngine } from "./cppSupport";
import { ExampleManager } from "./exampleManager";
import { AnalysisManager,
         isCompilerParserEnabled,
         makeCompilerParserContext } from "./intellisense";
import { LibraryManager, resolveCustomLibraries } from "./libraryManager";
import { askAfterNoResponse,
         ensureUploadPort,
         isBoardNotRespondingLine,
         UploadAbort,
         uploadNeedsSerialPort,
         vscodeUploadPortUi } from "./uploadPort";
import { VscodeSettings } from "./vscodeSettings";

import { arduinoChannel } from "../common/outputChannel";
import { ArduinoWorkspace } from "../common/workspace";
import { UsbDetector } from "../serialmonitor/usbDetector";
import { ProgrammerManager } from "./programmerManager";

/**
 * Supported build modes. For further explanation see the documentation
 * of ArduinoApp.build().
 * The strings are used for status reporting within the above function.
 */
export enum BuildMode {
    Verify = "Verifying",
    Analyze = "Analyzing",
    Upload = "Uploading",
    CliUpload = "Uploading using Arduino CLI",
    UploadProgrammer = "Uploading (programmer)",
    CliUploadProgrammer = "Uploading (programmer) using Arduino CLI",
}

function translateBuildMode(buildMode: BuildMode): string {
    switch (buildMode) {
        case BuildMode.Verify: return vscode.l10n.t("Verifying");
        case BuildMode.Analyze: return vscode.l10n.t("Analyzing");
        case BuildMode.Upload: return vscode.l10n.t("Uploading");
        case BuildMode.CliUpload: return vscode.l10n.t("Uploading using Arduino CLI");
        case BuildMode.UploadProgrammer: return vscode.l10n.t("Uploading (programmer)");
        case BuildMode.CliUploadProgrammer: return vscode.l10n.t("Uploading (programmer) using Arduino CLI");
        default: return buildMode;
    }
}

/**
 * Décrit l'échec d'un appel au CLI.
 *
 * Un `spawn` qui n'a pas pu démarrer (exécutable absent, droits refusés) n'a pas
 * de code de sortie : `error.code` vaut alors "ENOENT"/"EACCES" ou rien du tout,
 * et l'ancien message affichait « Exit with code={0} » avec le marqueur en clair.
 */
function describeCliFailure(rejection: any): string {
    if (!rejection) {
        return vscode.l10n.t("Arduino CLI failed for an unknown reason.");
    }
    // util.spawn rejette enveloppé : { error } quand le processus n'a pas pu démarrer,
    // { code } pour une sortie non nulle. Sans ce déballage, un ENOENT ne correspondait
    // à aucune branche et sortait en « raison inconnue », masquant la vraie cause.
    const error: any = rejection.error || rejection;
    if (error.code === "ENOENT") {
        return vscode.l10n.t("Arduino CLI not found: check the arduino.commandPath setting.");
    }
    if (error.code === "EACCES" || error.code === "EPERM") {
        return vscode.l10n.t("Arduino CLI could not be run: permission denied.");
    }
    if (typeof error.code === "number") {
        return vscode.l10n.t("Exit with code={0}", error.code);
    }
    return error.message
        ? vscode.l10n.t("Arduino CLI failed: {0}", error.message)
        : vscode.l10n.t("Arduino CLI failed for an unknown reason.");
}

/**
 * Represent an Arduino application powered by Arduino CLI.
 */
export class ArduinoApp {

    private _boardManager: BoardManager;

    private _libraryManager: LibraryManager;

    private _exampleManager: ExampleManager;

    private _programmerManager: ProgrammerManager;

    /**
     * IntelliSense analysis manager.
     * Makes sure that analysis builds and regular builds go along
     * and that multiple subsequent analysis requests - as triggered
     * by board/board-configuration changes - are bundled to a single
     * analysis build run.
     */
    private _analysisManager: AnalysisManager;

    /**
     * Indicates if a build is currently in progress.
     * If so any call to this.build() will return false immediately.
     */
    private _building: boolean = false;

    /** Mode de la construction en cours (undefined si aucune). */
    private _buildingMode: BuildMode | undefined;

    /** Promesse de la construction en cours : on l'attend après avoir interrompu une analyse. */
    private _buildingDone: Promise<boolean> | undefined;

    /**
     * Arrêt de l'analyse IntelliSense en cours. Une vérification ou un téléversement
     * demandé par l'utilisateur passe devant : l'analyse est tuée, pas la demande ignorée.
     */
    private _analyzeAbort: util.SpawnAbort | undefined;

    /** Vrai si la dernière analyse a été interrompue au profit d'une compilation de l'utilisateur. */
    private _lastAnalysisInterrupted: boolean = false;

    /**
     * Posé par _build() quand l'utilisateur a choisi un autre port après un téléversement
     * sans réponse : build() relance alors le téléversement sans relâcher _building.
     */
    private _uploadRetryRequested: boolean = false;

    /**
     * Posé après qu'une bibliothèque manquante a été installée : build() relance
     * alors la vérification/téléversement sans que l'utilisateur ait à recliquer.
     */
    private _libraryRetryRequested: boolean = false;

    /**
     * Sortie accumulée du dernier appel à arduino-cli pour une compilation : on y
     * cherche après coup « fatal error: X.h: No such file or directory ». Tronquée
     * à ~256 Ko (la seule ligne qui nous intéresse arrive dans les premiers kilos).
     */
    private _lastCompileOutput: string = "";
    private static readonly COMPILE_OUTPUT_LIMIT = 256 * 1024;

    /**
     * @param {IArduinoSettings} _settings ArduinoSetting object.
     */
    constructor(private _settings: IArduinoSettings) {
        // Issue #76: Increase analysis delay to reduce CPU load from repeated analysis triggers
        const analysisDelayMs = 1000 * 5;
        // L'analyse exige une compilation propre : avec un dossier de construction
        // chaud, arduino-cli n'emet aucune ligne de compilateur et il n'y a rien a
        // analyser. Le surcout (~3 s) est acceptable car AnalysisManager ne declenche
        // que sur un vrai changement des `#include` ou de la carte.
        this._analysisManager = new AnalysisManager(
            () => this._building,
            async () => { await this.build(BuildMode.Analyze, undefined, true); },
            analysisDelayMs);
    }

    /**
     * Refresh package index state when starting up.
     * @param {boolean} force - Whether force initialize the arduino
     */
    public async initialize(force: boolean = false) {
        if (force || !util.fileExistsSync(path.join(this._settings.packagePath, "package_index.json"))) {
            try {
                await this.installBoard("dummy", "", "", true);
            } catch (ex) {
            }
        }

        if (this._settings.analyzeOnSettingChange) {
            // set up event handling for IntelliSense analysis
            // L'origine est écrite dans la sortie Arduino au lancement de l'analyse :
            // une compilation « surprise » doit pouvoir s'expliquer.
            const requestAnalysis = async (origin: string) => {
                if (isCompilerParserEnabled()) {
                    await this._analysisManager.requestAnalysis(origin);
                }
            };
            const dc = DeviceContext.getInstance();
            dc.onChangeBoard(() => requestAnalysis(vscode.l10n.t("board changed in arduino.yaml")));
            dc.onChangeConfiguration(() => requestAnalysis(vscode.l10n.t("board configuration changed in arduino.yaml")));
            dc.onChangeSketch(() => requestAnalysis(vscode.l10n.t("sketch changed in arduino.yaml")));

            // Ajouter un `#include` est le cas courant qu'aucun des evenements ci-dessus
            // ne couvre : installer une bibliotheque puis l'inclure ne changeait ni la
            // carte ni le croquis choisi, la configuration restait donc figee et les
            // en-tetes soulignes en rouge.
            // AnalysisManager ne recompile que si la liste des `#include` a reellement
            // change (cf. isConfigUpToDate) : une sauvegarde ordinaire ne coute rien.
            vscode.workspace.onDidSaveTextDocument((document) => {
                const ext = path.extname(document.fileName).toLowerCase();
                if (![".ino", ".pde", ".h", ".hpp", ".c", ".cpp"].includes(ext)) {
                    return;
                }
                // Hors du dossier du croquis courant : sans effet sur sa configuration.
                if (!dc.sketch || !ArduinoWorkspace.rootPath) {
                    return;
                }
                const sketchDir = path.dirname(path.resolve(ArduinoWorkspace.rootPath, dc.sketch));
                if (path.dirname(path.resolve(document.fileName)) !== sketchDir) {
                    return;
                }
                requestAnalysis(vscode.l10n.t("file saved: {0}", path.basename(document.fileName)));
            });
        }
    }

    /**
     * Initialize the arduino library.
     * @param {boolean} force - Whether force refresh library index file
     */
    public async initializeLibrary(force: boolean = false) {
        if (force || !util.fileExistsSync(path.join(this._settings.packagePath, "library_index.json"))) {
            try {
                // Use the dummy library to initialize library indexes.
                await this.installLibrary("dummy", "", true);
            } catch (ex) {
            }
        }
    }

    /**
     * Met à jour les fichiers d'index du CLI (cores ou bibliothèques).
     * @param kind "core" ou "lib"
     * @param showOutput afficher la sortie brute du CLI
     */
    public async updateIndex(kind: "core" | "lib", showOutput: boolean = true) {
        const args = [kind, "update-index", ...this.getAdditionalUrlsArgs()];
        await util.spawn(this._settings.commandPath, args, undefined,
            { channel: showOutput ? arduinoChannel.channel : undefined });
    }

    /**
     * URLs additionnelles (réglage VS Code + preferences.txt hérité de l'IDE 1.x)
     * sous forme de flag global du CLI. Vide si aucune URL configurée.
     */
    public getAdditionalUrlsArgs(): string[] {
        const settingsUrls = VscodeSettings.getInstance().additionalUrls || [];
        let preferencesUrls: string[] = [];
        const preferences = this._settings.preferences;
        if (preferences && preferences.has("boardsmanager.additional.urls")) {
            preferencesUrls = util.toStringArray(preferences.get("boardsmanager.additional.urls"));
        }
        const urls = util.union(settingsUrls, preferencesUrls).filter((u) => !!u);
        return urls.length ? ["--additional-urls", urls.join(",")] : [];
    }

    /**
     * Returns true if a build is currently in progress.
     */
    public get building() {
        return this._building;
    }

    public get lastAnalysisInterrupted() {
        return this._lastAnalysisInterrupted;
    }

    /**
     * Runs the arduino builder to build/compile and - if necessary - upload
     * the current sketch.
     * @param buildMode Build mode.
     *  * BuildMode.Upload: Compile and upload
     *  * BuildMode.UploadProgrammer: Compile and upload using the user
     *     selectable programmer
     *  * BuildMode.Analyze: Compile, analyze the output and generate
     *     IntelliSense configuration from it.
     *  * BuildMode.Verify: Just compile.
     * All build modes except for BuildMode.Analyze run interactively, i.e. if
     * something is missing, it tries to query the user for the missing piece
     * of information (sketch, board, etc.). Analyze runs non interactively and
     * just returns false.
     * @param buildDir Override the build directory set by the project settings
     * with the given directory.
     * @param forceClean Force une compilation propre (`--clean`). Indispensable
     *  pour une reconstruction IntelliSense demandée par l'utilisateur : avec un
     *  dossier de construction déjà chaud, arduino-cli n'émet aucune ligne de
     *  compilateur et il n'y a donc rien à analyser.
     * @returns true on success, false if
     *  * another build is currently in progress
     *  * board- or programmer-manager aren't initialized yet
     *  * or something went wrong during the build
     */
    public async build(buildMode: BuildMode, buildDir?: string, forceClean: boolean = false) {

        if (!this._boardManager || !this._programmerManager) {
            return false;
        }

        // Construction déjà en cours. Avant : toute demande était abandonnée en silence,
        // si bien qu'un téléversement cliqué pendant une analyse de fond (déclenchée par
        // une sauvegarde, un changement de carte ou une autre extension) ne faisait rien,
        // et l'utilisateur ne voyait que la compilation de l'analyse.
        let analysisInterrupted = false;
        while (this._building) {
            if (buildMode === BuildMode.Analyze) {
                return false;
            }
            if (this._buildingMode !== BuildMode.Analyze) {
                vscode.window.showInformationMessage(vscode.l10n.t(
                    "A build is already in progress ({0}): wait for it to finish.",
                    translateBuildMode(this._buildingMode)));
                return false;
            }
            arduinoChannel.info(vscode.l10n.t(
                "IntelliSense analysis interrupted: {0} requested.", translateBuildMode(buildMode)));
            analysisInterrupted = true;
            if (this._analyzeAbort) {
                this._analyzeAbort.abort("superseded");
            }
            await this._buildingDone.catch(() => false);
        }

        this._building = true;
        this._buildingMode = buildMode;
        this._analyzeAbort = buildMode === BuildMode.Analyze ? new util.SpawnAbort() : undefined;

        const buildWithRetry = async () => {
            let ret: boolean;
            do {
                this._uploadRetryRequested = false;
                this._libraryRetryRequested = false;
                this._lastCompileOutput = "";
                ret = await this._build(buildMode, buildDir, forceClean);
                // Compilation échouée sur un en-tête manquant : proposer l'installation
                // puis relancer la MÊME commande. Les modes CliUpload* ne compilent pas,
                // Analyze est silencieux par construction — on les écarte.
                if (!ret
                    && buildMode !== BuildMode.CliUpload
                    && buildMode !== BuildMode.CliUploadProgrammer
                    && buildMode !== BuildMode.Analyze
                    && !this._uploadRetryRequested) {
                    await this._offerMissingLibraryInstall();
                }
            } while (!ret && (this._uploadRetryRequested || this._libraryRetryRequested));
            return ret;
        };

        const done = buildWithRetry()
        .then((ret) => {
            this._building = false;
            this._buildingMode = undefined;
            return ret;
        })
        .catch((reason) => {
            this._building = false;
            this._buildingMode = undefined;
            logger.notifyUserError("ArduinoApp.build",
                                   reason,
                                   `Unhandled exception when cleaning up build "${buildMode}": ${JSON.stringify(reason)}`);
            return false;
        });
        this._buildingDone = done;
        const ownAbort = this._analyzeAbort;
        const result = await done;
        if (buildMode === BuildMode.Analyze) {
            this._lastAnalysisInterrupted = !!(ownAbort && ownAbort.reason);
        }
        // L'analyse interrompue reste à faire : redemandée (sans effet si la
        // compilation qui vient de passer a déjà mis la configuration à jour).
        if (analysisInterrupted && isCompilerParserEnabled()) {
            this._analysisManager.requestAnalysis(vscode.l10n.t("analysis interrupted earlier"));
        }
        return result;
    }

    // Include the *.h header files from selected library to the arduino sketch.
    public async includeLibrary(libraryPath: string) {
        if (!ArduinoWorkspace.rootPath) {
            return;
        }
        const dc = DeviceContext.getInstance();
        const appPath = path.join(ArduinoWorkspace.rootPath, dc.sketch);
        if (util.fileExistsSync(appPath)) {
            // glob n'accepte que des séparateurs "/" : normaliser le chemin Windows
            const hFiles = glob.sync(`${libraryPath.replace(/\\/g, "/")}/*.h`, {
                nodir: true,
                matchBase: true,
            });
            const hIncludes = hFiles.map((hFile) => {
                return `#include <${path.basename(hFile)}>`;
            }).join(os.EOL);

            // Open the sketch and bring up it to current visible view.
            const textDocument = await vscode.workspace.openTextDocument(appPath);
            await vscode.window.showTextDocument(textDocument, vscode.ViewColumn.One, true);
            const activeEditor = vscode.window.visibleTextEditors.find((textEditor) => {
                return path.resolve(textEditor.document.fileName) === path.resolve(appPath);
            });
            if (activeEditor) {
                // Insert *.h at the beginning of the sketch code.
                await activeEditor.edit((editBuilder) => {
                    editBuilder.insert(new vscode.Position(0, 0), `${hIncludes}${os.EOL}${os.EOL}`);
                });
            }
        }
    }

     /**
      * Installs arduino board package.
      * (If using the aduino CLI this installs the corrosponding core.)
      * @param {string} packageName - board vendor
      * @param {string} arch - board architecture
      * @param {string} version - version of board package or core to download
      * @param {boolean} [showOutput=true] - show raw output from command
      */
    public async installBoard(packageName: string, arch: string = "", version: string = "", showOutput: boolean = true) {
        arduinoChannel.show();
        // Héritage : installBoard("dummy") signifie « rafraîchir les index des packages »
        const updatingIndex = packageName === "dummy" && !arch && !version;
        if (updatingIndex) {
            arduinoChannel.start(vscode.l10n.t("Update package index files..."));
            try {
                await this.updateIndex("core", showOutput);
                arduinoChannel.end(vscode.l10n.t("Updated package index files."));
            } catch (error) {
                arduinoChannel.error(describeCliFailure(error));
                throw error;
            }
            return;
        }

        arduinoChannel.start(vscode.l10n.t("Install package - {0}...", packageName));
        arduinoChannel.info(`${packageName}${arch && ":" + arch}${version && ":" + version}`);
        try {
            // Le CLI gère lui-même le remplacement de version : pas de nettoyage préalable
            await util.spawn(this._settings.commandPath,
                ["core", "install", `${packageName}${arch && ":" + arch}${version && "@" + version}`,
                 ...this.getAdditionalUrlsArgs()],
                undefined,
                { channel: showOutput ? arduinoChannel.channel : null });
            arduinoChannel.end(vscode.l10n.t("Installed board package - {0}", packageName));
        } catch (error) {
            // Le CLI moderne sort 0 si le package est déjà installé : tout code non nul est une vraie erreur
            arduinoChannel.error(describeCliFailure(error));
            throw error;
        }
    }

    public uninstallBoard(boardName: string, packagePath: string) {
        arduinoChannel.start(vscode.l10n.t("Uninstall board package - {0}...", boardName));
        util.rmdirRecursivelySync(packagePath);
        arduinoChannel.end(vscode.l10n.t("Uninstalled board package - {0}", boardName));
    }

    /**
     * Downloads or updates a library
     * @param {string} libName - name of the library to download
     * @param {string} version - version of library to download
     * @param {boolean} [showOutput=true] - show raw output from command
     */

    public async installLibrary(libName: string, version: string = "", showOutput: boolean = true) {
        arduinoChannel.show();
        // Héritage : installLibrary("dummy") signifie « rafraîchir l'index des bibliothèques »
        const updatingIndex = (libName === "dummy" && !version);
        if (updatingIndex) {
            arduinoChannel.start(vscode.l10n.t("Update library index files..."));
            try {
                await this.updateIndex("lib", showOutput);
                arduinoChannel.end(vscode.l10n.t("Updated library index files."));
            } catch (error) {
                arduinoChannel.error(describeCliFailure(error));
                throw error;
            }
            return;
        }

        arduinoChannel.start(vscode.l10n.t("Install library - {0}", libName));
        try {
            await util.spawn(this._settings.commandPath,
                ["lib", "install", `${libName}${version && "@" + version}`],
                undefined,
                { channel: showOutput ? arduinoChannel.channel : undefined });
            arduinoChannel.end(vscode.l10n.t("Installed library - {0}", libName));
        } catch (error) {
            // Le CLI moderne sort 0 si la bibliothèque est déjà installée : tout code non nul est une vraie erreur
            arduinoChannel.error(describeCliFailure(error));
            throw error;
        }
    }

    public uninstallLibrary(libName: string, libPath: string) {
        arduinoChannel.start(vscode.l10n.t("Remove library - {0}", libName));
        util.rmdirRecursivelySync(libPath);
        arduinoChannel.end(vscode.l10n.t("Removed library - {0}", libName));
    }

    public openExample(example) {
        function tmpName(name) {
            let counter = 0;
            let candidateName = name;
            // eslint-disable-next-line no-constant-condition
            while (true) {
                if (!util.fileExistsSync(candidateName) && !util.directoryExistsSync(candidateName)) {
                    return candidateName;
                }
                counter++;
                candidateName = `${name}_${counter}`;
            }
        }

        // Step 1: Copy the example project to a temporary directory.
        const sketchPath = path.join(this._settings.sketchbookPath, "generated_examples");
        if (!util.directoryExistsSync(sketchPath)) {
            util.mkdirRecursivelySync(sketchPath);
        }
        let destExample = "";
        if (util.directoryExistsSync(example)) {
            destExample = tmpName(path.join(sketchPath, path.basename(example)));
            util.cp(example, destExample);
        } else if (util.fileExistsSync(example)) {
            const exampleName = path.basename(example, path.extname(example));
            destExample = tmpName(path.join(sketchPath, exampleName));
            util.mkdirRecursivelySync(destExample);
            util.cp(example, path.join(destExample, path.basename(example)));
        }
        if (destExample) {
            // Step 2: Scaffold the example project to an arduino project.
            const items = fs.readdirSync(destExample);
            const sketchFile = items.find((item) => {
                return util.isArduinoFile(path.join(destExample, item));
            });
            if (sketchFile) {
                // Generate arduino.yaml
                const dc = DeviceContext.getInstance();
                // Pas de port inventé (l'ancien COM1 n'existait presque jamais et coûtait dix
                // tentatives d'avrdude) : sans port, le téléversement demandera d'en choisir un.
                const arduinoConfig = {
                    sketch: sketchFile,
                    port: dc.port || undefined,
                    board: dc.board,
                    configuration: dc.configuration,
                };
                const arduinoConfigFilePath = path.join(destExample, constants.ARDUINO_CONFIG_FILE);
                util.mkdirRecursivelySync(path.dirname(arduinoConfigFilePath));
                fs.writeFileSync(arduinoConfigFilePath, util.dumpYAML(arduinoConfig));
            }

            // Step 3: Open the sketch file in a new tab on the right side.
            const sketchFileToOpen = items.find((item) => util.isArduinoFile(path.join(destExample, item)));
            if (sketchFileToOpen) {
                vscode.commands.executeCommand("vscode.open", vscode.Uri.file(path.join(destExample, sketchFileToOpen)),
                    { viewColumn: vscode.ViewColumn.Beside, preview: false });
            } else {
                vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(destExample), true);
            }
        }
        return destExample;
    }

    public get settings() {
        return this._settings;
    }

    public get boardManager() {
        return this._boardManager;
    }

    public set boardManager(value: BoardManager) {
        this._boardManager = value;
    }

    public get libraryManager() {
        return this._libraryManager;
    }

    public set libraryManager(value: LibraryManager) {
        this._libraryManager = value;
    }

    public get exampleManager() {
        return this._exampleManager;
    }

    public set exampleManager(value: ExampleManager) {
        this._exampleManager = value;
    }

    public get programmerManager() {
        return this._programmerManager;
    }

    public set programmerManager(value: ProgrammerManager) {
        this._programmerManager = value;
    }

    /**
     * Runs the pre or post build command.
     * Usually before one of
     *  * verify
     *  * upload
     *  * upload using programmer
     * @param dc Device context prepared during one of the above actions
     * @param what "pre" if the pre-build command should be run, "post" if the
     * post-build command should be run.
     * @returns True if successful, false on error.
     */
    protected async runPrePostBuildCommand(dc: DeviceContext,
                                           environment: any,
                                           what: "pre" | "post"): Promise<boolean> {
        const cmdline = what === "pre"
            ? dc.prebuild
            : dc.postbuild;

        if (!cmdline) {
            return true; // Successfully done nothing.
        }

        arduinoChannel.info(vscode.l10n.t("Running {0}-build command: \"{1}\"", what, cmdline));
        let cmd: string;
        let args: string[];
        // pre-/post-build commands feature full bash support on UNIX systems.
        // On Windows you have full cmd support.
        if (os.platform() === "win32") {
            args = [];
            cmd = cmdline;
        } else {
            args = ["-c", cmdline];
            cmd = "bash";
        }
        try {
            await util.spawn(cmd,
                                args,
                                {
                                    shell: os.platform() === "win32",
                                    cwd: ArduinoWorkspace.rootPath,
                                    env: {...environment},
                                },
                                { channel: arduinoChannel.channel });
        } catch (ex) {
            const msg = ex.error
                ? `${ex.error}`
                : ex.code
                    ? `Exit code = ${ex.code}`
                    : JSON.stringify(ex);
            arduinoChannel.error(vscode.l10n.t("Running {0}-build command failed: {1}", what, msg));
            return false;
        }
        return true;
    }

    /**
     * Checks if the line contains memory usage information
     * @param line output line to check
     * @returns {bool} true if line contains memory usage information
     */
    private isMemoryUsageInformation(line: string) {
        return line.startsWith("Sketch uses ") || line.startsWith("Global variables use ");
    }

    /**
     * Private implementation. Not to be called directly. The wrapper build()
     * manages the build state.
     * @param buildMode See build()
     * @param buildDir See build()
     * @param forceClean See build()
     * @see https://github.com/arduino/Arduino/blob/master/build/shared/manpage.adoc
     */
    private async _build(buildMode: BuildMode, buildDir?: string, forceClean: boolean = false): Promise<boolean> {
        const dc = DeviceContext.getInstance();
        const args: string[] = [];
        const verbose = VscodeSettings.getInstance().outputVerbosity === "verbose";

        if (!this.boardManager.currentBoard) {
            if (buildMode !== BuildMode.Analyze) {
                logger.notifyUserError("boardManager.currentBoard", new Error(constants.messages.NO_BOARD_SELECTED));
            }
            return false;
        }
        const boardDescriptor = this.boardManager.currentBoard.getBuildConfig();

        args.push("-b", boardDescriptor);

        // Issue #50/PR #59: Support local arduino-cli.yaml config file
        const cliConfigFile = VscodeSettings.getInstance().arduinoCliConfigFile;
        if (cliConfigFile && ArduinoWorkspace.rootPath) {
            const configPath = path.resolve(ArduinoWorkspace.rootPath, cliConfigFile);
            if (util.fileExistsSync(configPath)) {
                args.push("--config-file", configPath);
            } else {
                arduinoChannel.warning(vscode.l10n.t("Arduino CLI config file not found: {0}", configPath));
            }
        }

        // Les modes CliUpload* utilisent "arduino-cli upload" qui ne connaît pas
        // les flags de compilation (--library, --build-property)
        const isCompileMode = buildMode !== BuildMode.CliUpload && buildMode !== BuildMode.CliUploadProgrammer;

        // Issue #50: Support custom library path
        // --library = une seule bibliothèque ; --libraries = dossier qui en contient plusieurs.
        // L'ancien --library systématique ignorait un dossier de bibliothèques.
        const custom = resolveCustomLibraries(this._settings.customLibraryPath);
        if (isCompileMode && custom) {
            if (custom.single) {
                args.push("--library", path.join(custom.root, custom.single));
            } else {
                args.push("--libraries", custom.root);
            }
        }

        if (!ArduinoWorkspace.rootPath) {
            vscode.window.showWarningMessage(vscode.l10n.t("Workspace doesn't seem to have a folder added to it yet."));
            return false;
        }

        if (!dc.sketch || !util.fileExistsSync(path.join(ArduinoWorkspace.rootPath, dc.sketch))) {
            if (buildMode === BuildMode.Analyze) {
                // Analyze runs non interactively
                return false;
            }
            if (!await dc.resolveMainSketch()) {
                vscode.window.showErrorMessage(vscode.l10n.t("No sketch file was found. Please specify the sketch in the arduino.yaml file"));
                return false;
            }
        }

        const isUploadMode = buildMode === BuildMode.Upload
            || buildMode === BuildMode.CliUpload
            || buildMode === BuildMode.UploadProgrammer
            || buildMode === BuildMode.CliUploadProgrammer;

        // Port contrôlé AVANT de lancer arduino-cli : vide ou débranché, avrdude
        // s'épuiserait en dix tentatives de synchronisation. Le ST-Link s'en passe, et un
        // programmateur USB (USBasp…) aussi : une carte nue n'offre souvent aucun port série.
        // Pour un programmateur série (Arduino as ISP), la détection du « not in sync » prend
        // le relais pendant le téléversement.
        let uploadPort: string | undefined;
        const viaProgrammer = buildMode === BuildMode.UploadProgrammer
            || buildMode === BuildMode.CliUploadProgrammer;
        if (isUploadMode) {
            if (viaProgrammer && !this.programmerManager.currentProgrammer) {
                logger.notifyUserError("programmerManager.currentProgrammer", new Error(constants.messages.NO_PROGRAMMMER_SELECTED));
                return false;
            }
            if (!viaProgrammer && uploadNeedsSerialPort(dc.configuration)) {
                uploadPort = await ensureUploadPort(vscodeUploadPortUi());
                if (!uploadPort) {
                    return false;
                }
            } else {
                uploadPort = dc.port || undefined;
            }
        }

        if (buildMode === BuildMode.Upload) {
            args.push("compile", "--upload");
        } else if (buildMode === BuildMode.CliUpload) {
            args.push("upload");
        } else if (buildMode === BuildMode.UploadProgrammer) {
            args.push("compile",
                "--upload",
                "--programmer", this.programmerManager.currentProgrammer);
        } else if (buildMode === BuildMode.CliUploadProgrammer) {
            args.push("upload",
                "--programmer", this.programmerManager.currentProgrammer);
        } else {
            args.unshift("compile");
        }
        if (uploadPort) {
            args.push("--port", uploadPort);
        }

        if (isCompileMode && dc.buildPreferences) {
            for (const pref of dc.buildPreferences) {
                // Note: BuildPrefSetting makes sure that each preference
                // value consists of exactly two items (key and value).
                args.push("--build-property", `${pref[0]}=${pref[1]}`);
            }
        }

        // Analyze always needs verbose to capture GCC commands for cocopa/IntelliSense
        if (verbose || buildMode === BuildMode.Analyze) {
            args.push("--verbose");
        }

        // L'analyse ne demande que la base de compilation (fork communautaire, PR #99) :
        // arduino-cli detecte les bibliotheques et ecrit compile_commands.json sans rien
        // compiler. clangd la consomme telle quelle ; pour l'extension C/C++, la ligne du
        // croquis y est relue puis passee a cocopa. Reserve au mode Analyze : le drapeau
        // arrete la construction avant l'edition de liens, un Verify ou un Upload ne
        // produirait plus de binaire. Mesure du fork sur ESP32-S3 : 2-3 s au lieu de
        // 3,5 s (11 s cache vide), sans compilation.
        const compilationDatabaseOnly = buildMode === BuildMode.Analyze && isCompilerParserEnabled(dc);
        if (compilationDatabaseOnly) {
            args.push("--only-compilation-database");
        }

        // Plus de `--clean` automatique : il servait a forcer l'affichage des lignes de
        // compilateur, que le cache taisait. La base les donne toujours, et nettoyer
        // viderait le cache de la compilation suivante. Seule une reconstruction
        // demandee explicitement (`forceClean`) nettoie encore.
        if (compilationDatabaseOnly && forceClean) {
            args.push("--clean");
        }

        await vscode.workspace.saveAll(false);

        // we prepare the channel here since all following code will
        // or at leas can possibly output to it.
        // Analyze est une compilation de fond pour IntelliSense : ne pas voler le focus
        // en ouvrant le panneau, seules les vraies compilations (Verify/Upload) l'affichent.
        if (buildMode !== BuildMode.Analyze) {
            arduinoChannel.show();
            if (VscodeSettings.getInstance().clearOutputOnBuild) {
                arduinoChannel.clear();
            }
        }
        arduinoChannel.start(vscode.l10n.t("{0} sketch '{1}'", translateBuildMode(buildMode), dc.sketch));

        // Issue #72: Properly resolve and validate output build path.
        // Un dossier de sortie est toujours fourni : sans lui arduino-cli compile dans un
        // dossier temporaire jete apres coup, donc tout est recompile a chaque fois.
        const rootPath = ArduinoWorkspace.rootPath ?? "";
        let outputSetting = buildDir || dc.output || constants.DEFAULT_BUILD_OUTPUT;
        buildDir = path.normalize(path.resolve(rootPath, outputSetting));

        // Garde-fou : le dossier de sortie ne doit jamais etre le projet lui-meme
        // (ex. output: "."), son contenu pouvant etre efface pendant la compilation.
        if (rootPath && path.resolve(buildDir) === path.resolve(rootPath)) {
            arduinoChannel.warning(vscode.l10n.t(
                "Invalid output path '{0}': it must not be the workspace folder itself. Falling back to '{1}'.",
                outputSetting, constants.DEFAULT_BUILD_OUTPUT));
            outputSetting = constants.DEFAULT_BUILD_OUTPUT;
            buildDir = path.normalize(path.resolve(rootPath, outputSetting));
        }

        // Ensure the build directory is created (including parent dirs)
        if (!util.directoryExistsSync(buildDir)) {
            util.mkdirRecursivelySync(buildDir);
        }

        args.push("--build-path", buildDir);

        arduinoChannel.info(vscode.l10n.t("Please see the build logs in output path: {0}", buildDir));

        // Environment variables passed to pre- and post-build commands
        const env = {
            VSCA_BUILD_MODE: buildMode,
            VSCA_SKETCH: dc.sketch,
            VSCA_BOARD: boardDescriptor,
            VSCA_WORKSPACE_DIR: ArduinoWorkspace.rootPath,
            VSCA_LOG_LEVEL: verbose ? constants.LogLevel.Verbose : constants.LogLevel.Info,
        };
        if (dc.port) {
            env["VSCA_SERIAL"] = dc.port;
        }
        if (buildDir) {
            env["VSCA_BUILD_DIR"] = buildDir;
        }

        // Analyze is an IntelliSense-only build — skip pre/post-build side effects
        if (buildMode !== BuildMode.Analyze && !await this.runPrePostBuildCommand(dc, env, "pre")) {
            return false;
        }

        // Téléversement : l'annulation, comme le premier « not in sync » d'avrdude, tue
        // arduino-cli ET ses fils, qui tiendraient sinon le port série.
        const abort = isUploadMode ? new util.SpawnAbort() : undefined;
        // Analyse : arrêt réservé à build(), quand l'utilisateur demande une vraie compilation.
        const analyzeAbort = this._analyzeAbort;

        // Pause USB detection during upload
        if (isUploadMode) {
            UsbDetector.getInstance().pauseListening();
        }

        // Push sketch as last argument
        args.push(path.join(ArduinoWorkspace.rootPath, dc.sketch));

        // Avec --only-compilation-database, arduino-cli lance les crochets prebuild du
        // coeur mais pas les postbuild. Les coeurs ESP32 s'en servent pour n'ecrire
        // -DARDUINO_CORE_BUILD dans `file_opts` que le temps de compiler le coeur : apres
        // une analyse en base seule, la macro y reste et fuirait dans le croquis (sur la
        // Nano ESP32 elle coupe le remappage des broches d'io_pin_remap.h).
        const cocopa = makeCompilerParserContext(dc, buildMode, buildDir,
            compilationDatabaseOnly ? [ESP32_CORE_BUILD_DEFINE] : []);

        const cleanup = async (result: "ok" | "error") => {
            let ret = true;
            if (result === "ok" && buildMode !== BuildMode.Analyze) {
                ret = await this.runPrePostBuildCommand(dc, env, "post");
            }
            // Aucune ligne de compilateur captee : analyse en base seule (rien n'a ete
            // compile) ou objet du croquis repris du cache (« Using previously compiled
            // file »). La commande se relit dans la base (fork communautaire, PR #180).
            if (result === "ok" && isCompileMode && cocopa.callback && !cocopa.hasResult()) {
                const command = readSketchCompileCommand(buildDir, dc.sketch);
                if (command) {
                    cocopa.callback(command);
                } else if (compilationDatabaseOnly && getCppEngine() !== CppEngine.Clangd) {
                    arduinoChannel.warning(vscode.l10n.t("No compile command for the sketch in {0}.",
                        path.join(buildDir, constants.COMPILE_COMMANDS_FILE)));
                }
            }
            await cocopa.conclude();
            if (isUploadMode) {
                UsbDetector.getInstance().resumeListening();
            }
            return ret;
        }

        // Wrap line-oriented callbacks to accept arbitrary chunks of data.
        // Uses \n as delimiter to handle both \n and \r\n regardless of platform.
        const wrapLineCallback = (callback: (line: string) => void) => {
            let buffer = "";
            return (data: string) => {
                buffer += data;
                let pos = buffer.indexOf("\n");
                while (pos >= 0) {
                    const line = buffer.substring(0, pos + 1);
                    buffer = buffer.substring(pos + 1);
                    callback(line);
                    pos = buffer.indexOf("\n");
                }
            };
        }

        // Inutile d'attendre les neuf autres tentatives d'avrdude : la carte ne répond pas.
        const watchUploadLine = (line: string) => {
            if (abort && isBoardNotRespondingLine(line)) {
                abort.abort(UploadAbort.NotResponding);
            }
        };

        const stdoutcb = wrapLineCallback((line: string) => {
            watchUploadLine(line);
            if (cocopa.callback) {
                cocopa.callback(line);
            }
            this._captureCompileLine(line);
            if (verbose) {
                arduinoChannel.channel.append(line);
            } else {
                // Output sketch memory usage in non-verbose mode
                if (this.isMemoryUsageInformation(line)) {
                    arduinoChannel.channel.append(line);
                }
            }
        });
        const stderrcb = wrapLineCallback((line: string) => {
            watchUploadLine(line);
            // Also feed stderr to CoCoPa: some toolchains or wrappers
            // may emit compiler commands on stderr instead of stdout
            if (cocopa.callback) {
                cocopa.callback(line);
            }
            this._captureCompileLine(line);
            if (os.platform() === "win32") {
                line = line.trim();
                if (line.length <= 0) {
                    return;
                }
                line = line.replace(/(?:\r|\r\n|\n)+/g, os.EOL);
                line = `${line}${os.EOL}`;
            }
            if (!verbose) {
                // Don't spill log with spurious info from the backend. This
                // list could be fetched from a config file to accommodate
                // messages of unknown board packages, newer backend revisions
                const filters = [
                    /^Picked\sup\sJAVA_TOOL_OPTIONS:\s+/,
                    /^\d+\d+-\d+-\d+T\d+:\d+:\d+.\d+Z\s(?:INFO|WARN)\s/,
                    /^(?:DEBUG|TRACE|INFO)\s+/,
                    // 2022-04-09 22:48:46.204 Arduino[55373:2073803] Arg 25: '--pref'
                    /^[\d\-.:\s]*Arduino\[[\d:]*\]/,
                ];
                for (const f of filters) {
                    if (line.match(f)) {
                        return;
                    }
                }
            }
            arduinoChannel.channel.append(line);
        });

        const runCli = () => util.spawn(
            this._settings.commandPath,
            args,
            { cwd: ArduinoWorkspace.rootPath },
            { /*channel: arduinoChannel.channel,*/ stdout: stdoutcb, stderr: stderrcb },
            abort || analyzeAbort,
        );
        // Téléversement dans une notification annulable ; la notification se referme
        // dès qu'arduino-cli s'arrête, avant la commande de post-construction.
        const cliRun = !abort ? runCli() : vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: vscode.l10n.t("{0} sketch '{1}'", translateBuildMode(buildMode), dc.sketch),
            cancellable: true,
        }, async (_progress, token) => {
            const subscription = token.onCancellationRequested(() => abort.abort(UploadAbort.Cancelled));
            try {
                return await runCli();
            } finally {
                subscription.dispose();
            }
        });

        // Un programmateur USB se passe de port : le message nomme alors le programmateur.
        const noResponseTarget = uploadPort
            || (viaProgrammer ? this.programmerManager.currentProgrammer : dc.port) || "?";
        const result = await cliRun.then(async () => {
            const ret = await cleanup("ok");
            if (ret) {
                arduinoChannel.end(vscode.l10n.t("{0} sketch '{1}'", translateBuildMode(buildMode), dc.sketch));
            }
            return ret;
        }, async (reason) => {
            if (analyzeAbort && analyzeAbort.reason) {
                // Analyse tuée pour laisser passer l'utilisateur : sortie partielle, on ne
                // conclut pas (cocopa écrirait une configuration incomplète).
                return false;
            }
            await cleanup("error");
            if (reason.aborted === UploadAbort.Cancelled) {
                arduinoChannel.warning(vscode.l10n.t("Upload cancelled."));
                return false;
            }
            if (reason.aborted === UploadAbort.NotResponding) {
                arduinoChannel.error(vscode.l10n.t(
                    "The board is not responding on {0}: check the port and the selected board.", noResponseTarget));
                return false;
            }
            const msg = reason.code
                ? `Exit with code=${reason.code}`
                : JSON.stringify(reason);
            arduinoChannel.error(vscode.l10n.t("{0} sketch '{1}': {2}", translateBuildMode(buildMode), dc.sketch, msg));
            return false;
        });

        // Fenêtre posée une fois la notification de progression refermée. Nouveau port
        // choisi : build() relance le téléversement.
        if (abort && abort.reason === UploadAbort.NotResponding && await askAfterNoResponse(noResponseTarget)) {
            this._uploadRetryRequested = true;
        }
        return result;
    }

    /**
     * Issue #85: Wait for a serial port to reappear after upload.
     * USB CDC boards (e.g. Arduino Uno R4 WiFi) may disappear during
     * programming and need time to re-enumerate.
     */

    /**
     * Accumule la sortie du CLI pendant une compilation. Tronqué à
     * `COMPILE_OUTPUT_LIMIT` octets : la ligne « fatal error » apparaît dans les
     * tout premiers kilos (avant les méga de template C++).
     */
    private _captureCompileLine(line: string): void {
        if (this._lastCompileOutput.length >= ArduinoApp.COMPILE_OUTPUT_LIMIT) {
            return;
        }
        this._lastCompileOutput += line;
    }

    /**
     * Compilation échouée sur un en-tête manquant (« fatal error: X.h: No such
     * file or directory ») : propose l'installation de la bibliothèque qui le
     * fournit, puis signale à build() de relancer la même commande.
     *
     * En-tête du lot « de base » d'Arduino (Servo, Stepper, LiquidCrystal…) :
     * on installe `Arduino_BuiltIn` d'un coup, comme Arduino IDE 2 au premier
     * lancement. Sinon : recherche dans l'index Arduino, candidat évident
     * installé directement, choix rapide à défaut.
     *
     * Jamais bloquant : un échec de recherche ou d'installation se signale
     * dans l'avertissement, sans empêcher l'utilisateur de reprendre la main.
     */
    private async _offerMissingLibraryInstall(): Promise<void> {
        const header = enTeteManquant(this._lastCompileOutput);
        if (!header) {
            return;
        }
        const cheminCli = this._settings.commandPath;
        if (!cheminCli) {
            return;
        }
        const install = vscode.l10n.t("Install the library");
        const choice = await vscode.window.showErrorMessage(
            vscode.l10n.t("The library that provides {0} is not installed on this computer.", header),
            install,
        );
        if (choice !== install) {
            return;
        }
        try {
            if (fourniParLaBase(header)) {
                // Servo, Stepper, LiquidCrystal… : tout le lot d'un coup.
                await vscode.window.withProgress(
                    {
                        location: vscode.ProgressLocation.Notification,
                        title: vscode.l10n.t(
                            "Installing the {0} library bundle (Servo, Stepper, LiquidCrystal, Ethernet, SD, Keyboard, Mouse, TFT, Firmata)...",
                            BIBLIOTHEQUES_DE_BASE),
                    },
                    () => installerBibliotheque(cheminCli, BIBLIOTHEQUES_DE_BASE),
                );
            } else {
                const candidats: ICandidat[] = await vscode.window.withProgress(
                    {
                        location: vscode.ProgressLocation.Notification,
                        title: vscode.l10n.t("Searching the Arduino library index for {0}...", header),
                    },
                    () => chercherBibliotheques(cheminCli, header),
                );
                if (candidats.length === 0) {
                    vscode.window.showWarningMessage(vscode.l10n.t(
                        "No library of the Arduino index provides {0}. Install it by hand (Library Manager).",
                        header));
                    return;
                }
                let retenu = candidatEvident(candidats);
                if (!retenu) {
                    const pick = await vscode.window.showQuickPick(
                        candidats.slice(0, 15).map((c) => ({
                            label: c.nom,
                            description: [c.version, c.auteur].filter(Boolean).join(" — "),
                            detail: c.phrase,
                            c,
                        })),
                        {
                            title: vscode.l10n.t("Which library provides {0}?", header),
                            ignoreFocusOut: true,
                        },
                    );
                    if (!pick) {
                        return;
                    }
                    retenu = pick.c;
                }
                await vscode.window.withProgress(
                    {
                        location: vscode.ProgressLocation.Notification,
                        title: vscode.l10n.t("Installing the {0} library...", retenu.nom),
                    },
                    () => installerBibliotheque(cheminCli, retenu!.nom),
                );
            }
        } catch (err) {
            vscode.window.showErrorMessage(
                vscode.l10n.t("Library installation failed: {0}", err instanceof Error ? err.message : String(err)));
            return;
        }
        this._libraryRetryRequested = true;
    }
}
