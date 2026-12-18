// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT license.

import * as child_process from "child_process";
import * as os from "os";
import * as path from "path";
import * as WinReg from "winreg";
import * as util from "../common/util";

import { cliEnv } from "../common/cliEnv";
import { getExecutableFileName, resolveArduinoPath } from "../common/platform";
import { ArduinoWorkspace } from "../common/workspace";
import { getDownloadedCliPath } from "./cliDownloader";

import { VscodeSettings } from "./vscodeSettings";

export interface IArduinoSettings {
    arduinoPath: string;
    commandPath: string;
    defaultExamplePath: string;
    packagePath: string;
    defaultPackagePath: string;
    defaultLibPath: string;
    sketchbookPath: string;
    preferencePath: string;
    preferences: Map<string, string>;
    analyzeOnSettingChange: boolean;
    usableCli: boolean;
    customLibraryPath: string;
    reloadPreferences(): void;
}

export class ArduinoSettings implements IArduinoSettings {
    private _arduinoPath: string;

    private _commandPath: string;

    private _packagePath: string;

    private _sketchbookPath: string;

    private _preferences: Map<string, string>;

    private _extensionPath: string;

    public constructor() {
    }

    public async initialize(extensionPath?: string) {
        this._extensionPath = extensionPath || "";
        const platform = os.platform();
        this._commandPath = VscodeSettings.getInstance().commandPath || "";
        // Un commandPath absolu et mort (réglage périmé, exécutable supprimé) masquerait le CLI
        // téléchargé : on le neutralise pour que la résolution reparte du chemin Arduino.
        if (this._commandPath !== "" && path.isAbsolute(this._commandPath)
            && !util.fileExistsSync(path.normalize(this._commandPath))) {
            this._commandPath = "";
        }
        await this.tryResolveArduinoPath();
        if (this._commandPath === "") {
            this._commandPath = getExecutableFileName("arduino-cli");
        }
        if (platform === "win32") {
            await this.updateWindowsPath();
        } else if (platform === "linux") {
            if (util.directoryExistsSync(path.join(this._arduinoPath, "portable"))) {
                this._packagePath = path.join(this._arduinoPath, "portable");
            } else {
                this._packagePath = path.join(process.env.HOME, ".arduino15");
            }

            if (this.preferences.get("sketchbook.path")) {
                if (util.directoryExistsSync(path.join(this._arduinoPath, "portable"))) {
                    this._sketchbookPath = path.join(this._arduinoPath, "portable", this.preferences.get("sketchbook.path"));
                } else {
                    this._sketchbookPath = this.preferences.get("sketchbook.path");
                }
            } else {
                this._sketchbookPath = path.join(process.env.HOME, "Arduino");
            }
        } else if (platform === "darwin") {
            if (util.directoryExistsSync(path.join(this._arduinoPath, "portable"))) {
                this._packagePath = path.join(this._arduinoPath, "portable");
            } else {
                this._packagePath = path.join(process.env.HOME, "Library/Arduino15");
            }

            if (this.preferences.get("sketchbook.path")) {
                if (util.directoryExistsSync(path.join(this._arduinoPath, "portable"))) {
                    this._sketchbookPath = path.join(this._arduinoPath, "portable", this.preferences.get("sketchbook.path"));
                } else {
                    this._sketchbookPath = this.preferences.get("sketchbook.path");
                }
            } else {
                this._sketchbookPath = path.join(process.env.HOME, "Documents/Arduino");
            }
        }

        // La vérité vient du CLI : arduino-cli.yaml (directories.user/data) peut pointer ailleurs
        // que le registre/preferences.txt — cause du bug « libs installées mais non détectées ».
        await this.applyCliConfigDirectories();
    }

    /**
     * Interroge `arduino-cli config dump` pour utiliser les dossiers réels du CLI
     * (sketchbook = directories.user, packages = directories.data).
     * En cas d'échec (CLI absent, version exotique), la résolution héritée est conservée.
     */
    private async applyCliConfigDirectories(): Promise<void> {
        const dumpArgs = ["config", "dump", "--json"];
        // Respecter un éventuel fichier de config CLI personnalisé (réglage arduino.arduinoCliConfigFile)
        const cliConfigFile = VscodeSettings.getInstance().arduinoCliConfigFile;
        if (cliConfigFile) {
            const resolved = path.isAbsolute(cliConfigFile)
                ? cliConfigFile
                : (ArduinoWorkspace.rootPath ? path.resolve(ArduinoWorkspace.rootPath, cliConfigFile) : "");
            if (resolved && util.fileExistsSync(resolved)) {
                dumpArgs.push("--config-file", resolved);
            }
        }

        const runDump = (args: string[]) => new Promise<string>((resolve, reject) => {
            child_process.execFile(this.commandPath, args, { timeout: 10000, env: cliEnv() }, (error, stdout) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(stdout);
                }
            });
        });

        try {
            let output: string;
            try {
                output = await runDump(dumpArgs);
            } catch (error) {
                // Anciennes versions du CLI (< 1.0) : --json s'écrit --format json
                output = await runDump(["config", "dump", "--format", "json"].concat(dumpArgs.slice(3)));
            }
            const parsed = JSON.parse(output);
            const config = parsed.config ?? parsed;
            if (config && config.directories) {
                if (config.directories.user) {
                    this._sketchbookPath = config.directories.user;
                }
                if (config.directories.data) {
                    this._packagePath = config.directories.data;
                }
            }
        } catch (error) {
            // CLI indisponible ou sortie inattendue : garder les chemins résolus ci-dessus
        }
    }

    public get arduinoPath(): string {
        return this._arduinoPath;
    }

    public get defaultExamplePath(): string {
        return path.join(this._arduinoPath, "examples");
    }

    public get packagePath(): string {
        return this._packagePath;
    }

    public get defaultPackagePath(): string {
        return path.join(this._arduinoPath, "hardware");
    }

    public get defaultLibPath(): string {
        return path.join(this._arduinoPath, "libraries");
    }

    public get commandPath(): string {
        if (path.isAbsolute(this._commandPath)) {
            return path.normalize(this._commandPath);
        }
        return path.join(this._arduinoPath, path.normalize(this._commandPath));
    }

    /**
     * Un arduino-cli réellement invocable existe-t-il ?
     * arduinoPath peut pointer sur un IDE Arduino 1.x (arduino.exe) sans fournir d'arduino-cli :
     * dans ce cas commandPath désigne un binaire absent et tous les appels CLI échouent.
     */
    public get usableCli(): boolean {
        return util.fileExistsSync(this.commandPath);
    }

    public get sketchbookPath() {
        return this._sketchbookPath;
    }

    /**
     * Réglage arduino.customLibraryPath résolu : un chemin relatif part de la racine
     * de l'espace de travail. Chaîne vide si non renseigné.
     */
    public get customLibraryPath(): string {
        const raw = (VscodeSettings.getInstance().customLibraryPath || "").trim();
        if (!raw) {
            return "";
        }
        if (path.isAbsolute(raw) || !ArduinoWorkspace.rootPath) {
            return path.normalize(raw);
        }
        return path.resolve(ArduinoWorkspace.rootPath, raw);
    }

    public get preferencePath() {
        return path.join(this.packagePath, "preferences.txt");
    }

    public get preferences() {
        if (!this._preferences) {
            this._preferences = util.parseConfigFile(this.preferencePath);
        }
        return this._preferences;
    }

    public get analyzeOnSettingChange(): boolean {
        return VscodeSettings.getInstance().analyzeOnSettingChange;
    }

    public reloadPreferences() {
        this._preferences = util.parseConfigFile(this.preferencePath);
        if (this.preferences.get("sketchbook.path")) {
            if (util.directoryExistsSync(path.join(this._arduinoPath, "portable"))) {
                this._sketchbookPath = path.join(this._arduinoPath, "portable", this.preferences.get("sketchbook.path"));
            } else {
                this._sketchbookPath = this.preferences.get("sketchbook.path");
            }
        }
    }

    /**
     * For Windows platform, there are two situations here:
     *  - User change the location of the default *Documents* folder.
     *  - Use the windows store Arduino app.
     */
    private async updateWindowsPath(): Promise<void> {
        let folder;
        try {
            folder = await util.getRegistryValues(WinReg.HKCU,
                "\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders",
                "Personal");
        } catch (ex) {
        }
        if (!folder) {
            folder = path.join(process.env.USERPROFILE, "Documents");
        }
        // For some case, docFolder parsed from win32 registry looks like "%USERPROFILE%\Documents,
        // Should replace the environment variables with actual value.
        folder = folder.replace(/%([^%]+)%/g, (match, p1) => {
            return process.env[p1];
        });
        if (util.directoryExistsSync(path.join(this._arduinoPath, "portable"))) {
            this._packagePath = path.join(this._arduinoPath, "portable");
        } else if (util.fileExistsSync(path.join(this._arduinoPath, "AppxManifest.xml"))) {
            this._packagePath = path.join(folder, "ArduinoData");
        } else {
            this._packagePath = path.join(process.env.LOCALAPPDATA, "Arduino15");
        }

        if (this.preferences.get("sketchbook.path")) {
            if (util.directoryExistsSync(path.join(this._arduinoPath, "portable"))) {
                this._sketchbookPath = path.join(this._arduinoPath, "portable", this.preferences.get("sketchbook.path"));
            } else {
                this._sketchbookPath = this.preferences.get("sketchbook.path");
            }
        } else {
            this._sketchbookPath = path.join(folder, "Arduino");
        }
    }

    private async tryResolveArduinoPath(): Promise<void> {
        // Query arduino path sequentially from the following places such as "vscode user settings", "system environment variables",
        // "usual software installation directory for each os".
        // 1. Search vscode user settings first.
        const configValue = VscodeSettings.getInstance().arduinoPath;
        if (!configValue || !configValue.trim()) {
            // 2 & 3. Resolve arduino path from system environment variables and usual software installation directory.
            this._arduinoPath = await Promise.resolve(resolveArduinoPath()) || "";
        } else {
            this._arduinoPath = configValue;
        }

        // 4. Un arduino-cli téléchargé par l'extension prime sur tout chemin — réglage compris —
        // qui ne fournit pas d'arduino-cli : réglage périmé, dossier supprimé, ou IDE Arduino 1.x
        // résolu en 2/3. Sans ce repli, un arduino.path mort rendait invisible le CLI installé.
        if (this._extensionPath) {
            const downloadedPath = getDownloadedCliPath(this._extensionPath);
            if (downloadedPath && (!this._arduinoPath || !this._arduinoPath.trim()
                || !util.fileExistsSync(path.join(this._arduinoPath, getExecutableFileName("arduino-cli"))))) {
                this._arduinoPath = downloadedPath;
            }
        }
    }

}
