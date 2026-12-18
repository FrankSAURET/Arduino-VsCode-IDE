// Copyright (c) Elektronik Workshop. All rights reserved.
// Licensed under the MIT license.

import * as ccp from "cocopa";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as vscode from "vscode";

import * as constants from "../common/constants";
import { arduinoChannel } from "../common/outputChannel";
import { ArduinoWorkspace } from "../common/workspace";
import { DeviceContext } from "../deviceContext";
import { ArduinoGccParser, IArduinoGccResult } from "./compilerCommandParser";
import { CppEngine, getCppEngine, readCompilerFromDatabase, syncCompilationDatabase,
         writeClangdConfig } from "./cppSupport";
import { VscodeSettings } from "./vscodeSettings";

export interface ICoCoPaContext {
    callback: (s: string) => void;
    conclude: () => Promise<void>;
    /** Vrai dès que le parseur a capturé la commande de compilation du croquis. */
    hasResult: () => boolean;
}

/** Extensions des fichiers d'un croquis susceptibles de porter des `#include`. */
const SKETCH_SOURCE_EXTENSIONS = [".ino", ".pde", ".h", ".hpp", ".c", ".cpp"];

/**
 * Empreinte des bibliothèques incluses par le croquis : liste triée et dédoublonnée
 * des `#include <...>` / `#include "..."` de tous ses fichiers source.
 *
 * Sert à décider si une analyse IntelliSense est réellement nécessaire. Seul un
 * changement de cette liste peut modifier les chemins d'en-têtes de la configuration :
 * réécrire le corps d'une fonction n'y change rien, et ne mérite donc pas la
 * compilation propre (~3 s) qu'exige la capture des commandes du compilateur.
 *
 * Les directives commentées sont ignorées — sans quoi mettre un `#include` en
 * commentaire déclencherait une analyse pour rien. L'analyse reste sommaire (pas de
 * préprocesseur complet) : une fausse détection coûte au pire une analyse inutile.
 *
 * @param sketchPath chemin du fichier principal du croquis
 * @returns empreinte stable, ou chaîne vide si le dossier est illisible
 */
export function computeIncludeFingerprint(sketchPath: string): string {
    try {
        const sketchDir = path.dirname(sketchPath);
        const files = fs.readdirSync(sketchDir)
            .filter((name) => SKETCH_SOURCE_EXTENSIONS.includes(path.extname(name).toLowerCase()))
            .sort();

        const includes = new Set<string>();
        for (const name of files) {
            let content: string;
            try {
                content = fs.readFileSync(path.join(sketchDir, name), "utf8");
            } catch {
                continue;
            }
            // Retire les commentaires avant de chercher les directives, pour ne pas
            // compter un `#include` neutralisé par l'auteur.
            const stripped = content
                .replace(/\/\*[\s\S]*?\*\//g, "")
                .replace(/\/\/[^\n]*/g, "");
            const re = /^[ \t]*#[ \t]*include[ \t]*[<"]([^>"]+)[>"]/gm;
            let match = re.exec(stripped);
            while (match) {
                includes.add(match[1].trim());
                match = re.exec(stripped);
            }
        }
        return Array.from(includes).sort().join("\n");
    } catch {
        return "";
    }
}

/** Empreinte des `#include` enregistrée lors de la dernière analyse réussie. */
function readStoredIncludeFingerprint(): string | undefined {
    if (!ArduinoWorkspace.rootPath) {
        return undefined;
    }
    try {
        return fs.readFileSync(
            path.join(ArduinoWorkspace.rootPath, constants.INTELLISENSE_INCLUDES_FILE), "utf8");
    } catch {
        return undefined;
    }
}

/**
 * Mémorise l'empreinte des `#include` du croquis. À n'appeler qu'après une analyse
 * réellement aboutie : enregistrer une empreinte sans configuration correspondante
 * ferait croire que tout est à jour et bloquerait les analyses suivantes.
 */
export function storeIncludeFingerprint(sketchPath: string | undefined): void {
    if (!ArduinoWorkspace.rootPath || !sketchPath) {
        return;
    }
    try {
        const target = path.join(ArduinoWorkspace.rootPath, constants.INTELLISENSE_INCLUDES_FILE);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, computeIncludeFingerprint(sketchPath), "utf8");
    } catch {
        // Dossier en lecture seule : on perd seulement l'optimisation, pas la fonction.
    }
}

function hasArduinoForcedInclude(configPath: string): boolean {
    try {
        const raw = fs.readFileSync(configPath, "utf8");
        const content = JSON.parse(raw) as {
            configurations?: Array<{
                name?: string;
                forcedInclude?: string[];
            }>;
        };
        const arduinoConfig = content.configurations?.find((configuration) => {
            return configuration?.name === constants.C_CPP_PROPERTIES_CONFIG_NAME;
        });
        if (!arduinoConfig || !Array.isArray(arduinoConfig.forcedInclude)) {
            return false;
        }
        return arduinoConfig.forcedInclude.some((includePath) => path.basename(includePath) === "Arduino.h");
    } catch {
        return false;
    }
}

function sanitizeCompilerOptions(options: string[] | undefined): string[] {
    if (!options) {
        return [];
    }

    const sanitized: string[] = [];
    for (let i = 0; i < options.length; i++) {
        const option = options[i];
        if (option === "-MMD" || option === "-MD") {
            continue;
        }
        if (option === "-MF" || option === "-MT" || option === "-MQ") {
            i++;
            continue;
        }
        sanitized.push(option);
    }
    return sanitized;
}

/**
 * Returns true if the combination of global enable/disable and project
 * specific override enable the auto-generation of the IntelliSense
 * configuration.
 */
export function isCompilerParserEnabled(dc?: DeviceContext) {
    if (!dc) {
        dc = DeviceContext.getInstance();
    }
    const globalDisable = VscodeSettings.getInstance().disableIntelliSenseAutoGen;
    const projectSetting = dc.intelliSenseGen;
    return projectSetting !== "disable" && !globalDisable ||
           projectSetting === "enable";
}

/**
 * Met en place la configuration IntelliSense de clangd : recopie de la base de
 * compilation produite par arduino-cli à la racine du projet, puis écriture du
 * `.clangd` qui neutralise les options gcc inconnues de clang.
 *
 * @param buildDir dossier de construction où arduino-cli a déposé la base
 * @param arduinoHeader chemin d'Arduino.h, inclus d'office comme le fait cpptools
 * @returns vrai si une base de compilation exploitable est en place
 */
function concludeClangd(dc: DeviceContext, buildDir: string | undefined, arduinoHeader: string | undefined): boolean {
    const rootPath = ArduinoWorkspace.rootPath;
    if (!rootPath) {
        return false;
    }

    // La base d'abord : c'est elle qui révèle le compilateur, donc la cible à
    // inscrire dans le `.clangd`.
    const sketchDir = dc.sketch
        ? path.dirname(path.resolve(rootPath, dc.sketch))
        : rootPath;
    const synced = buildDir ? syncCompilationDatabase(rootPath, buildDir, sketchDir) : false;
    const hasDatabase = synced || fs.existsSync(path.join(rootPath, constants.COMPILE_COMMANDS_FILE));

    if (hasDatabase) {
        writeClangdConfig(rootPath, arduinoHeader, readCompilerFromDatabase(rootPath));
    }

    if (synced) {
        arduinoChannel.info(vscode.l10n.t("IntelliSense configuration updated for clangd ({0}).",
            constants.COMPILE_COMMANDS_FILE));
        return true;
    }

    // La base manque : soit la construction a été servie par le cache, soit le CLI
    // est trop ancien pour `--only-compilation-database`. Une base déjà en place
    // reste valable, sinon on le signale sans faire échouer la construction.
    if (hasDatabase) {
        arduinoChannel.info(vscode.l10n.t("No new IntelliSense data captured (build cache reused). Existing configuration kept."));
        return true;
    }
    arduinoChannel.warning(vscode.l10n.t("Failed to generate IntelliSense configuration."));
    return false;
}

/**
 * Creates a context which is used for compiler command parsing
 * during building (verify, upload, ...).
 *
 * This context makes sure that it can be used in those sections
 * without having to check whether this feature is en- or disabled
 * and keeps the calling context more readable.
 *
 * @param dc The device context of the caller.
 * @param removeDefines macros à écarter des defines de la configuration
 * (ex. ARDUINO_CORE_BUILD resté dans `file_opts` après une analyse en base seule).
 *
 * Possible enhancements:
 *
 * * Order of includes: Perhaps insert the internal includes at the front
 *     as at least for the forcedIncludes IntelliSense seems to take the
 *     order into account.
 */
export function makeCompilerParserContext(dc: DeviceContext, buildMode?: string, buildDir?: string,
                                          removeDefines: string[] = []): ICoCoPaContext {

    if (!isCompilerParserEnabled(dc)) {
        return {
            callback: undefined,
            conclude: async () => {
                arduinoChannel.info(vscode.l10n.t("IntelliSense auto-configuration disabled."));
            },
            hasResult: () => false,
        };
    }

    const engines = makeCompilerParserEngines(dc);
    const runner = new ccp.Runner(engines);

    // Set up the callback to be called after parsing
    const _concludeInner = async () => {
        const engine = getCppEngine();

        if (!runner.result) {
            // clangd ne dépend pas de la capture des commandes de compilation : la base
            // produite par arduino-cli suffit. On tente donc la recopie avant d'abandonner.
            if (engine === CppEngine.Clangd && concludeClangd(dc, buildDir, undefined)) {
                return;
            }
            // Determine whether this build mode is upload-only (no compilation)
            const isUploadOnly = buildMode === "Uploading using Arduino CLI"
                              || buildMode === "Uploading (programmer) using Arduino CLI";
            // Check whether an existing IntelliSense config is already present
            const cppConfigPath = path.join(ArduinoWorkspace.rootPath, constants.CPP_CONFIG_FILE);
            const hasExistingConfig = fs.existsSync(cppConfigPath);

            if (isUploadOnly) {
                // Upload-only modes never compile — no IntelliSense data is expected
                arduinoChannel.info(vscode.l10n.t("IntelliSense configuration skipped (upload-only, no compilation)."));
                return;
            }
            if (hasExistingConfig) {
                // Compilation was requested but the build cache was reused,
                // so no compiler commands were emitted. The existing config
                // is still valid — this is not an error.
                arduinoChannel.info(vscode.l10n.t("No new IntelliSense data captured (build cache reused). Existing configuration kept."));
                return;
            }
            // Genuine failure: compilation should have produced output but didn't
            arduinoChannel.warning(vscode.l10n.t("Failed to generate IntelliSense configuration."));
            return;
        }

        // Normalize compiler and include paths (resolve ".." and ".")
        runner.result.normalize();
        // Remove invalid paths
        await runner.result.cleanup();

        if (removeDefines.length) {
            runner.result.defines = runner.result.defines.filter((define) =>
                removeDefines.indexOf(define.split("=")[0]) === -1);
        }

        // PR #84: Normalize "--param name value" into "--param=name=value" for IntelliSense/clang compatibility
        // GCC accepts both forms but clang (used by IntelliSense) only accepts --param=name=value
        if (runner.result.options) {
            const normalizedOptions: string[] = [];
            for (let i = 0; i < runner.result.options.length; i++) {
                const opt = runner.result.options[i];
                if (opt === "--param" && i + 1 < runner.result.options.length) {
                    const nextOpt = runner.result.options[i + 1];
                    // If next arg looks like "name=value" or just "name value" pattern
                    normalizedOptions.push(`--param=${nextOpt}`);
                    i++; // skip next argument
                } else {
                    normalizedOptions.push(opt);
                }
            }
            runner.result.options = sanitizeCompilerOptions(normalizedOptions);
        }

        // Search for Arduino.h in the include paths - we need it for a
        // forced include - users expect Arduino symbols to be available
        // in main sketch without having to include the header explicitly
        const ardHeader = await runner.result.findFile("Arduino.h");
        if (!ardHeader.length) {
            arduinoChannel.warning(vscode.l10n.t("Unable to locate \"Arduino.h\" within IntelliSense include paths."));
        }

        // clangd se nourrit de la base de compilation, pas d'un c_cpp_properties.json :
        // le chemin d'Arduino.h trouvé ci-dessus lui sert de « -include ». clang développe
        // lui-même les `@fichier` de la base : rien d'autre à lui transmettre.
        if (engine === CppEngine.Clangd) {
            concludeClangd(dc, buildDir, ardHeader[0]);
            return;
        }

        // cpptools : les `-include` de la commande (arduino-esp32 3.x en pose dans ses
        // fichiers de réponse) s'ajoutent à Arduino.h, sans doublon.
        const gccResult = runner.result as IArduinoGccResult;
        const forcedIncludes = Array.from(new Set([
            ...(gccResult.forcedIncludes || []),
            ...ardHeader,
        ]));

        // Add USB Connected macro to defines
        runner.result.defines.push("USBCON");

        // Issue #70: Add ARDUINO define for compatibility - many libraries check for this
        // The value 10800+ corresponds to Arduino IDE 1.8+
        if (!runner.result.defines.find((d) => d.startsWith("ARDUINO="))) {
            runner.result.defines.push("ARDUINO=10813");
        }

        // The C++ standard is set to the following default value if no compiler flag has been found.
        const content = new ccp.CCppPropertiesContentResult(runner.result,
                                                            constants.C_CPP_PROPERTIES_CONFIG_NAME,
                                                            ccp.CCppPropertiesISMode.Gcc_X64,
                                                            ccp.CCppPropertiesCStandard.C11,
                                                            ccp.CCppPropertiesCppStandard.Cpp11,
                                                            forcedIncludes.length ? forcedIncludes : undefined);
        // GCC applique les `-std=` dans l'ordre : le dernier l'emporte. cocopa garde le
        // premier, d'où une norme C++ fausse quand le cœur en empile plusieurs.
        if (gccResult.effectiveCppStandard) {
            content.configurations[0].cppStandard = gccResult.effectiveCppStandard;
        }

        try {

            const cmd = os.platform() === "darwin" ? "Cmd" : "Ctrl";
            const help = vscode.l10n.t("To manually rebuild your IntelliSense configuration run \"{0}+Alt+I\"", cmd);
            const pPath = path.join(ArduinoWorkspace.rootPath, constants.CPP_CONFIG_FILE);
            const prop = new ccp.CCppProperties();
            prop.read(pPath);
            prop.merge(content, ccp.CCppPropertiesMergeMode.ReplaceSameNames);
            if (prop.write(pPath)) {
                arduinoChannel.info(vscode.l10n.t("IntelliSense configuration updated. {0}", help));
            } else {
                arduinoChannel.info(vscode.l10n.t("IntelliSense configuration already up to date. {0}", help));
            }
        } catch (e) {
            arduinoChannel.error(vscode.l10n.t("Failed to read or write IntelliSense configuration: {0}", JSON.stringify(e)));
        }
    };

    /**
     * Enveloppe qui mémorise l'empreinte des `#include` une fois l'analyse terminée,
     * mais seulement si une configuration exploitable est bien en place. Enregistrer
     * une empreinte sans configuration correspondante ferait passer le projet pour à
     * jour et empêcherait toute analyse ultérieure.
     */
    const _conclude = async () => {
        await _concludeInner();
        if (!ArduinoWorkspace.rootPath || !dc.sketch) {
            return;
        }
        const configPath = path.join(ArduinoWorkspace.rootPath,
            getCppEngine() === CppEngine.Clangd
                ? constants.COMPILE_COMMANDS_FILE
                : constants.CPP_CONFIG_FILE);
        if (fs.existsSync(configPath)) {
            storeIncludeFingerprint(path.join(ArduinoWorkspace.rootPath, dc.sketch));
        }
    };

    return {
        callback: runner.callback(),
        conclude: _conclude,
        hasResult: () => Boolean(runner.result),
    };
}

/**
 * Assembles compiler parser engines which then will be used to find the main
 * sketch's compile command and parse the infomation from it required for
 * assembling an IntelliSense configuration from it.
 *
 * It could return multiple engines for different compilers or - if necessary -
 * return specialized engines based on the current board architecture.
 *
 * @param dc Current device context used to generate the engines.
 */
function makeCompilerParserEngines(dc: DeviceContext) {
    const sketch = path.basename(dc.sketch);
    const trigger = ccp.getTriggerForArduinoGcc(sketch);
    // Analyseur maison : développe les fichiers de réponse `@fichier` avant cocopa.
    const gccParserEngine = new ArduinoGccParser(trigger, ArduinoWorkspace.rootPath || process.cwd());
    return [gccParserEngine];
}

// Not sure why eslint fails to detect usage of these enums, so disable checking.
/**
 * Possible states of AnalysisManager's state machine.
 */
enum AnalysisState {
    /**
     * No analysis request pending.
     */
    Idle = "idle",
    /**
     * Analysis request pending. Waiting for the time out to expire or for
     * another build to complete.
     */
    Waiting = "waiting",
    /**
     * Analysis in progress.
     */
    Analyzing = "analyzing",
    /**
     * Analysis in progress with yet another analysis request pending.
     * As soon as the current analysis completes the manager will directly
     * enter the Waiting state.
     */
    AnalyzingWaiting = "analyzing and waiting",
}

/**
 * Events (edges) which cause state changes within AnalysisManager.
 */
enum AnalysisEvent {
    /**
     * The only external event. Requests an analysis to be run.
     */
    AnalysisRequest,
    /**
     * The internal wait timeout expired.
     */
    WaitTimeout,
    /**
     * The current analysis build finished.
     */
    AnalysisBuildDone,
}

/**
 * This class manages analysis builds for the automatic IntelliSense
 * configuration synthesis. Its primary purposes are:
 *
 *  * delaying analysis requests caused by DeviceContext setting change
 *      events such that multiple subsequent requests don't cause
 *      multiple analysis builds
 *  * make sure that an analysis request is postponed when another build
 *      is currently in progress
 */
export class AnalysisManager {

    /** The manager's state. */
    private _state: AnalysisState = AnalysisState.Idle;
    /** A callback used by the manager to query if the build backend is busy. */
    private _isBuilding: () => boolean;
    /** A callback used by the manager to initiate an analysis build. */
    private _doBuild: () => Promise<void>;
    /** Timeout for the timeouts/delays in milliseconds. */
    private _waitPeriodMs: number;
    /** The internal timer used to implement the above timeouts and delays. */
    private _timer: NodeJS.Timer;
    /** Issue #76: Track consecutive analysis to prevent infinite loop */
    private _consecutiveAnalysisCount: number = 0;
    private _maxConsecutiveAnalysis: number = 3;
    private _lastAnalysisTime: number = 0;
    /** Origines des demandes en attente, écrites dans la sortie au lancement de l'analyse. */
    private _origins: Set<string> = new Set<string>();

    /**
     * Constructor.
     * @param isBuilding Provide a callback which returns true if another build
     * is currently in progress.
     * @param doBuild Provide a callback which runs the analysis build.
     * @param waitPeriodMs The delay the manger should wait for potential new
     * analysis request. This delay is used as polling interval as well when
     * checking for ongoing builds.
     */
    constructor(isBuilding: () => boolean,
                doBuild: () => Promise<void>,
                waitPeriodMs: number = 1000) {
        this._isBuilding = isBuilding;
        this._doBuild = doBuild;
        this._waitPeriodMs = waitPeriodMs;
    }

    /**
     * File an analysis request.
     * The analysis will be delayed until no further requests are filed
     * within a wait period or until any build in progress has terminated.
     * Issue #76: Rate-limit consecutive analysis to prevent CPU overload.
     */
    public async requestAnalysis(origin?: string) {
        const now = Date.now();
        // Reset consecutive count if enough time has passed
        if (now - this._lastAnalysisTime > this._waitPeriodMs * 10) {
            this._consecutiveAnalysisCount = 0;
        }
        if (this._consecutiveAnalysisCount >= this._maxConsecutiveAnalysis) {
            arduinoChannel.warning(vscode.l10n.t("Analysis request throttled to prevent high CPU usage. Try rebuilding IntelliSense manually."));
            return;
        }
        if (this.isConfigUpToDate()) {
            return;
        }
        if (origin) {
            this._origins.add(origin);
        }
        await this.update(AnalysisEvent.AnalysisRequest);
    }

    private isConfigUpToDate(): boolean {
        if (!ArduinoWorkspace.rootPath) {
            return false;
        }
        // Chaque moteur a son fichier : c_cpp_properties.json pour cpptools,
        // compile_commands.json pour clangd.
        const isClangd = getCppEngine() === CppEngine.Clangd;
        const configPath = path.join(ArduinoWorkspace.rootPath,
            isClangd ? constants.COMPILE_COMMANDS_FILE : constants.CPP_CONFIG_FILE);
        if (!fs.existsSync(configPath)) {
            return false;
        }
        if (!isClangd && !hasArduinoForcedInclude(configPath)) {
            return false;
        }
        const configMtime = fs.statSync(configPath).mtimeMs;
        const arduinoJsonPath = path.join(ArduinoWorkspace.rootPath, constants.ARDUINO_CONFIG_FILE);
        const arduinoMtime = fs.existsSync(arduinoJsonPath) ? fs.statSync(arduinoJsonPath).mtimeMs : 0;
        if (configMtime <= arduinoMtime) {
            // Carte ou configuration de carte modifiée : les chemins d'en-têtes du
            // cœur changent, l'analyse s'impose.
            return false;
        }

        // La date du croquis ne dit rien d'utile : réécrire le corps d'une fonction ne
        // change aucun chemin d'en-tête. Seule la liste des `#include` compte.
        const dc = DeviceContext.getInstance();
        const sketchPath = dc.sketch ? path.join(ArduinoWorkspace.rootPath, dc.sketch) : null;
        if (!sketchPath || !fs.existsSync(sketchPath)) {
            return true;
        }
        const stored = readStoredIncludeFingerprint();
        if (stored === undefined) {
            // Aucune empreinte enregistrée : soit la configuration vient d'une version
            // anterieure de l'extension, soit l'enregistrement a echoue (dossier en
            // lecture seule). Dans les deux cas on considère la configuration valable —
            // la déclarer obsolète relancerait une compilation propre à CHAQUE
            // sauvegarde, sans jamais pouvoir s'arrêter. L'analyse reste déclenchable
            // à la main, et le prochain changement de carte la relancera.
            return true;
        }
        return computeIncludeFingerprint(sketchPath) === stored;
    }

    /**
     * Update the manager's state machine.
     * @param event The event which will cause the state transition.
     *
     * Implementation note: asynchronous edge actions must be called after
     * setting the new state since they don't return immediately.
     */
    private async update(event: AnalysisEvent) {

        switch (this._state) {

            case AnalysisState.Idle:
                if (event === AnalysisEvent.AnalysisRequest) {
                    this._state = AnalysisState.Waiting;
                    this.startWaitTimeout();
                }
                break;

            case AnalysisState.Waiting:
                if (event === AnalysisEvent.AnalysisRequest) {
                    // every new request restarts timer
                    this.startWaitTimeout();
                } else if (event === AnalysisEvent.WaitTimeout) {
                    if (this._isBuilding()) {
                        // another build in progress, continue waiting
                        this.startWaitTimeout();
                    } else {
                        // no other build in progress -> launch analysis
                        this._state = AnalysisState.Analyzing;
                        await this.startAnalysis();
                    }
                }
                break;

            case AnalysisState.Analyzing:
                if (event === AnalysisEvent.AnalysisBuildDone) {
                    this._state = AnalysisState.Idle;
                } else if (event === AnalysisEvent.AnalysisRequest) {
                    this._state = AnalysisState.AnalyzingWaiting;
                }
                break;

            case AnalysisState.AnalyzingWaiting:
                if (event === AnalysisEvent.AnalysisBuildDone) {
                    // emulate the transition from idle to waiting
                    // (we don't care if this adds an additional
                    // timeout - event driven analysis is not time-
                    // critical)
                    this._state = AnalysisState.Idle;
                    await this.update(AnalysisEvent.AnalysisRequest);
                }
                break;
        }
    }

    /**
     * Starts the wait timeout timer.
     * If it's already running, the current timer is stopped and restarted.
     * The timeout callback will then update the state machine.
     */
    private startWaitTimeout() {
        if (this._timer) {
            clearTimeout(this._timer);
        }
        this._timer = setTimeout(() => {
            // reset timer variable first - calling update can cause
            // the timer to be restarted.
            this._timer = undefined;
            this.update(AnalysisEvent.WaitTimeout);
        }, this._waitPeriodMs);
    }

    /**
     * Starts the analysis build.
     * When done, the callback will update the state machine.
     */
    private async startAnalysis() {
        this._consecutiveAnalysisCount++;
        this._lastAnalysisTime = Date.now();
        const origins = Array.from(this._origins).join(", ");
        this._origins.clear();
        arduinoChannel.info(vscode.l10n.t("Automatic IntelliSense analysis (cause: {0}).",
            origins || vscode.l10n.t("unknown")));
        await this._doBuild()
        .then(() => {
            this.update(AnalysisEvent.AnalysisBuildDone);
        })
        .catch((reason) => {
            this.update(AnalysisEvent.AnalysisBuildDone);
        });
    }
}
