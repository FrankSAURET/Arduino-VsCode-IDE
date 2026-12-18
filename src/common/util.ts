// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT license.

import * as child_process from "child_process";
import * as fs from "fs";
import * as iconv from "iconv-lite";
import * as yaml from "js-yaml";
import * as os from "os";
import * as path from "path";
import * as properties from "properties";
import * as vscode from "vscode";
import * as WinReg from "winreg";
import { cliEnv } from "./cliEnv";
import { arduinoChannel } from "./outputChannel";

const encodingMapping: object = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../misc", "codepageMapping.json"), "utf8"));

/**
 * This function will detect the file existing in the sync mode.
 * @function fileExistsSync
 * @argument {string} filePath
 */
export function fileExistsSync(filePath: string): boolean {
    try {
        return fs.statSync(filePath).isFile();
    } catch (e) {
        return false;
    }
}

/**
 * This function will detect the directoy existing in the sync mode.
 * @function directoryExistsSync
 * @argument {string} dirPath
 */
export function directoryExistsSync(dirPath: string): boolean {
    try {
        return fs.statSync(dirPath).isDirectory();
    } catch (e) {
        return false;
    }
}

/**
 * This function will implement the same function as the fs.readdirSync,
 * besides it could filter out folders only when the second argument is true.
 * @function readdirSync
 * @argument {string} dirPath
 * @argument {boolean} folderOnly
 */
export function readdirSync(dirPath: string, folderOnly: boolean = false): string[] {
    const dirs = fs.readdirSync(dirPath);
    if (folderOnly) {
        return dirs.filter((subdir) => {
            return directoryExistsSync(path.join(dirPath, subdir));
        });
    } else {
        return dirs;
    }
}

/**
 * Recursively create directories. Equals to "mkdir -p"
 * @function mkdirRecursivelySync
 * @argument {string} dirPath
 */
export function mkdirRecursivelySync(dirPath: string): void {
    if (directoryExistsSync(dirPath)) {
        return;
    }
    const dirname = path.dirname(dirPath);
    if (path.normalize(dirname) === path.normalize(dirPath)) {
        fs.mkdirSync(dirPath);
    } else if (directoryExistsSync(dirname)) {
        fs.mkdirSync(dirPath);
    } else {
        mkdirRecursivelySync(dirname);
        fs.mkdirSync(dirPath);
    }
}

/**
 * Recursively delete files. Equals to "rm -rf"
 * @function rmdirRecursivelySync
 * @argument {string} rootPath
 */
export function rmdirRecursivelySync(rootPath: string): void {
    if (fs.existsSync(rootPath)) {
        fs.readdirSync(rootPath).forEach((file) => {
            const curPath = path.join(rootPath, file);
            if (fs.lstatSync(curPath).isDirectory()) { // recurse
                rmdirRecursivelySync(curPath);
            } else { // delete file
                fs.unlinkSync(curPath);
            }
        });
        fs.rmdirSync(rootPath);
    }
}

function copyFileSync(src, dest, overwrite: boolean = true) {
    if (!fileExistsSync(src) || (!overwrite && fileExistsSync(dest))) {
        return;
    }
    const BUF_LENGTH = 64 * 1024;
    const buf = new Buffer(BUF_LENGTH);
    let lastBytes = BUF_LENGTH;
    let pos = 0;
    let srcFd = null;
    let destFd = null;

    try {
        srcFd = fs.openSync(src, "r");
    } catch (error) {
    }

    try {
        destFd = fs.openSync(dest, "w");
    } catch (error) {
    }

    try {
        while (lastBytes === BUF_LENGTH) {
            lastBytes = fs.readSync(srcFd, buf, 0, BUF_LENGTH, pos);
            fs.writeSync(destFd, buf, 0, lastBytes);
            pos += lastBytes;
        }
    } catch (error) {
    }

    if (srcFd) {
        fs.closeSync(srcFd);
    }
    if (destFd) {
        fs.closeSync(destFd);
    }
}

function copyFolderRecursivelySync(src, dest) {
    if (!directoryExistsSync(src)) {
        return;
    }
    if (!directoryExistsSync(dest)) {
        mkdirRecursivelySync(dest);
    }

    const items = fs.readdirSync(src);
    for (const item of items) {
        const fullPath = path.join(src, item);
        const targetPath = path.join(dest, item);
        if (directoryExistsSync(fullPath)) {
            copyFolderRecursivelySync(fullPath, targetPath);
        } else if (fileExistsSync(fullPath)) {
            copyFileSync(fullPath, targetPath);
        }
    }
}

/**
 * Copy files & directories recursively. Equals to "cp -r"
 * @argument {string} src
 * @argument {string} dest
 */
export function cp(src, dest) {
    if (fileExistsSync(src)) {
        let targetFile = dest;
        if (directoryExistsSync(dest)) {
            targetFile = path.join(dest, path.basename(src));
        }
        if (!path.relative(src, targetFile)) {
            // if the source and target file is the same, skip copying.
            return;
        }
        copyFileSync(src, targetFile);
    } else if (directoryExistsSync(src)) {
        copyFolderRecursivelySync(src, dest);
    } else {
        throw new Error(`No such file or directory: ${src}`);
    }
}

/**
 * Check if the specified file is an arduino file (*.ino, *.pde).
 * @argument {string} filePath
 */
export function isArduinoFile(filePath): boolean {
    return fileExistsSync(filePath) && isSketchFileName(filePath);
}

/**
 * Croquis Arduino d'après le seul nom (.ino, ou .pde d'avant Arduino 1.0), sans accès disque.
 */
export function isSketchFileName(filePath: string): boolean {
    return /\.(ino|pde)$/i.test(filePath);
}

/**
 * Send a command to arduino
 * @param {string} command - base command path (either Arduino IDE or CLI)
 * @param {vscode.OutputChannel} outputChannel - output display channel
 * @param {string[]} [args=[]] - arguments to pass to the command
 * @param {any} [options={}] - options and flags for the arguments
 * @param {(string) => {}} - callback for stdout text
 */
// La page de codes de la console ne change pas en cours de session : on ne
// paie l'appel synchrone a chcp.com qu'une fois. Sans ce cache, chaque
// verification/televersement fige la boucle d'evenements de l'hote d'extensions.
let cachedConsoleCodepage: string | undefined;

function getConsoleCodepage(): string {
    if (cachedConsoleCodepage === undefined) {
        const chcp = child_process.execSync("chcp.com", { timeout: 5000, windowsHide: true });
        cachedConsoleCodepage = chcp.toString().split(":").pop().trim();
    }
    return cachedConsoleCodepage;
}

/**
 * Interrompt de l'extérieur un processus lancé par spawn(), descendance comprise.
 *
 * arduino-cli lance avrdude (ou esptool…) en processus fils : tuer le seul
 * arduino-cli laisserait le fils tourner et garder le port série ouvert.
 */
export class SpawnAbort {
    private _reason: string | undefined;
    private _listener: (() => void) | undefined;

    /** Motif passé à abort(), undefined tant que rien n'a été interrompu. */
    public get reason(): string | undefined {
        return this._reason;
    }

    /** Tue l'arbre de processus. Seul le premier appel compte. */
    public abort(reason: string) {
        if (this._reason !== undefined) {
            return;
        }
        this._reason = reason;
        if (this._listener) {
            this._listener();
        }
    }

    /** Réservé à spawn() : branche l'action d'arrêt sur le processus lancé. */
    public bind(listener: () => void) {
        this._listener = listener;
        // Interruption demandée avant même le lancement : on l'applique aussitôt.
        if (this._reason !== undefined) {
            listener();
        }
    }
}

/**
 * Tue un processus et toute sa descendance.
 * Windows : `taskkill /T` suit la filiation. Ailleurs : le processus doit avoir été
 * lancé `detached`, il dirige alors son propre groupe, qu'un pid négatif désigne en bloc.
 */
export function killProcessTree(pid: number): Promise<void> {
    return new Promise((resolve) => {
        if (os.platform() === "win32") {
            child_process.execFile("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }, () => resolve());
            return;
        }
        try {
            process.kill(-pid, "SIGTERM");
        } catch {
            // Groupe introuvable (processus lancé sans `detached`) : on vise au moins le processus lui-même.
            try {
                process.kill(pid, "SIGTERM");
            } catch {
                // Déjà terminé.
            }
        }
        resolve();
    });
}

export function spawn(
    command: string,
    args: string[] = [],
    options: child_process.SpawnOptions = {},
    output?: {channel?: vscode.OutputChannel,
              stdout?: (s: string) => void,
              stderr?: (s: string) => void},
    abort?: SpawnAbort,
): Thenable<object> {
    return new Promise((resolve, reject) => {
        // Dossier de travail par défaut : celui de l'extension. S'il a disparu (mise à jour
        // interrompue pendant que l'extension tourne), spawn échoue en ENOENT et le CLI passe
        // pour introuvable alors qu'il est bien là : repli sur le dossier personnel.
        if (!options.cwd) {
            const extensionDir = path.resolve(path.join(__dirname, ".."));
            options.cwd = directoryExistsSync(extensionDir) ? extensionDir : os.homedir();
        }
        // Hors Windows, un groupe de processus propre est la seule façon d'atteindre les fils.
        // Sous Windows `detached` ouvrirait une console : taskkill /T n'en a pas besoin.
        if (abort && os.platform() !== "win32") {
            options.detached = true;
        }
        // Un env explicite (commandes avant/après compilation) reste tel quel : il appartient à l'utilisateur.
        options.env = options.env || cliEnv();
        const child = child_process.spawn(command, args, options);

        let exited = false;
        let killing: Promise<void> | undefined;
        if (abort && child.pid) {
            abort.bind(() => {
                if (exited) {
                    return;
                }
                killing = killProcessTree(child.pid);
                // Un fils sourd à SIGTERM ne doit pas bloquer le port série indéfiniment. Le
                // minuteur survit à la sortie d'arduino-cli : c'est le fils qu'il vise.
                if (os.platform() !== "win32") {
                    const forceKillTimer = setTimeout(() => {
                        try {
                            process.kill(-child.pid, "SIGKILL");
                        } catch {
                            // Déjà terminé.
                        }
                    }, 3000);
                    forceKillTimer.unref();
                }
            });
        }

        let codepage = "65001";
        if (os.platform() === "win32") {
            codepage = getArduinoL4jCodepage(command.replace(/.exe$/i, ".l4j.ini"));
            if (!codepage) {
                try {
                    codepage = getConsoleCodepage();
                } catch (error) {
                    arduinoChannel.warning(vscode.l10n.t("Defaulting to code page 850 because chcp.com failed. Ensure your path includes %SystemRoot%\\system32: {0}", error.message));
                    codepage = "850";
                }
            }
        }

        if (output) {
            if (output.channel || output.stdout) {
                child.stdout.on("data", (data: Buffer) => {
                    const decoded = decodeData(data, codepage);
                    if (output.stdout) {
                        output.stdout(decoded);
                    }
                    if (output.channel) {
                        output.channel.append(decoded);
                    }
                });
            }
            if (output.channel || output.stderr) {
                child.stderr.on("data", (data: Buffer) => {
                    const decoded = decodeData(data, codepage);
                    if (output.stderr) {
                        output.stderr(decoded);
                    }
                    if (output.channel) {
                        output.channel.append(decoded);
                    }
                });
            }
        }

        child.on("error", (error) => reject({ error }));
        child.on("exit", (code, signal) => {
            exited = true;
            if (abort && abort.reason !== undefined) {
                // Un processus tué peut sortir avec 0 sous Windows : l'interruption prime toujours.
                // arduino-cli peut mourir avant ses fils : attendre la fin de taskkill, pour
                // qu'une relance trouve le port série libéré.
                Promise.resolve(killing).then(() => reject({ code, signal, aborted: abort.reason }));
            } else if (code === 0) {
                resolve({ code });
            } else {
                reject({ code });
            }
        });
    });
}

export function getArduinoL4jCodepage(filePath: string): string | undefined {
    const encoding = parseConfigFile(filePath).get("-Dfile.encoding");
    if (encoding === "UTF8") {
        return "65001";
    }
    return Object.keys(encodingMapping).reduce((r, key) => {
        return encodingMapping[key] === encoding ? key : r;
    }, undefined);
}

export function decodeData(data: Buffer, codepage: string): string {
    if (Object.prototype.hasOwnProperty.call(encodingMapping, codepage)) {
        return iconv.decode(data, encodingMapping[codepage]);
    }
    return data.toString();
}

export function tryParseJSON(jsonString: string) {
    try {
        const jsonObj = JSON.parse(jsonString);
        if (jsonObj && typeof jsonObj === "object") {
            return jsonObj;
        }
    } catch (ex) { }

    return undefined;
}

function stripUndefinedProperties(value: any): any {
    if (Array.isArray(value)) {
        return value.map((entry) => stripUndefinedProperties(entry));
    }
    if (value && typeof value === "object") {
        const result = {};
        for (const key of Object.keys(value)) {
            const normalizedValue = stripUndefinedProperties(value[key]);
            if (normalizedValue !== undefined) {
                result[key] = normalizedValue;
            }
        }
        return result;
    }
    return value;
}

export function tryParseYAML(yamlString: string) {
    try {
        const yamlObj = yaml.load(yamlString);
        if (yamlObj && typeof yamlObj === "object" && !Array.isArray(yamlObj)) {
            return yamlObj;
        }
    } catch (ex) { }

    return undefined;
}

export function dumpYAML(value: any): string {
    const yamlString = yaml.dump(stripUndefinedProperties(value), {
        indent: 4,
        noRefs: true,
        lineWidth: -1,
    });
    return `${yamlString.trimEnd()}${os.EOL}`;
}

export function isJunk(filename: string): boolean {
    // tslint:disable-next-line
    const re = /^npm-debug\.log$|^\..*\.swp$|^\.DS_Store$|^\.AppleDouble$|^\.LSOverride$|^Icon\r$|^\._.*|^\.Spotlight-V100(?:$|\/)|\.Trashes|^__MACOSX$|~$|^Thumbs\.db$|^ehthumbs\.db$|^Desktop\.ini$/;
    return re.test(filename);
}

export function filterJunk(files: any[]): any[] {
    return files.filter((file) => !isJunk(file));
}

export function parseProperties(propertiesFile: string): Thenable<object> {
    return new Promise((resolve, reject) => {
        properties.parse(propertiesFile, { path: true }, (error, obj) => {
            if (error) {
                reject(error);
            } else {
                resolve(obj);
            }
        });
    });
}

export function formatVersion(version: string): string {
    if (!version) {
        return version;
    }
    const versions = String(version).split(".");
    if (versions.length < 2) {
        versions.push("0");
    }
    if (versions.length < 3) {
        versions.push("0");
    }
    return versions.join(".");
}

export function trim(value: any) {
    if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
            value[i] = trim(value[i]);
        }
    } else if (typeof value === "string") {
        value = value.trim();
    }
    return value;
}

export function union(a: any[], b: any[], compare?: (item1, item2) => boolean) {
    const result = [].concat(a);
    b.forEach((item) => {
        const exist = result.find((element) => {
            return (compare ? compare(item, element) : Object.is(item, element));
        });
        if (!exist) {
            result.push(item);
        }
    });
    return result;
}

/**
 * This method pads the current string with another string (repeated, if needed)
 * so that the resulting string reaches the given length.
 * The padding is applied from the start (left) of the current string.
 * @argument {string} sourceString
 * @argument {string} targetLength
 * @argument {string} padString
 */
export function padStart(sourceString: string, targetLength: number, padString?: string): string {
    if (!sourceString) {
        return sourceString;
    }

    if (!(String.prototype as any).padStart) {
        // https://github.com/uxitten/polyfill/blob/master/string.polyfill.js
        padString = String(padString || " ");
        if (sourceString.length > targetLength) {
            return sourceString;
        } else {
            targetLength = targetLength - sourceString.length;
            if (targetLength > padString.length) {
                padString += padString.repeat(targetLength / padString.length); // append to original to ensure we are longer than needed
            }
            return padString.slice(0, targetLength) + sourceString;
        }
    } else {
        return (sourceString as any).padStart(targetLength, padString);
    }
}

export function parseConfigFile(fullFileName, filterComment: boolean = true): Map<string, string> {
    const result = new Map<string, string>();

    if (fileExistsSync(fullFileName)) {
        const rawText = fs.readFileSync(fullFileName, "utf8");
        const lines = rawText.split("\n");
        lines.forEach((line) => {
            if (line) {
                line = line.trim();
                if (filterComment) {
                    if (line.trim() && line.startsWith("#")) {
                        return;
                    }
                }
                const separator = line.indexOf("=");
                if (separator > 0) {
                    const key = line.substring(0, separator).trim();
                    const value = line.substring(separator + 1, line.length).trim();
                    result.set(key, value);
                }
            }
        });
    }
    return result;
}

export function getRegistryValues(hive: string, key: string, name: string): Promise<string> {
    return new Promise((resolve, reject) => {
        try {
            const regKey = new WinReg({
                hive,
                key,
            });

            regKey.valueExists(name, (e, exists) => {
                if (e) {
                    return reject(e);
                }
                if (exists) {
                    regKey.get(name, (err, result) => {
                        if (!err) {
                            resolve(result ? result.value : "");
                        } else {
                            reject(err);
                        }
                    });
                } else {
                    resolve("");
                }
            });
        } catch (ex) {
            reject(ex);
        }
    });
}

export function convertToHex(number, width = 0) {
    return padStart(number.toString(16), width, "0");
}

/**
 * If given an string, splits the string on commas. If given an array, returns
 * the array. All strings in the output are trimmed.
 * @param value String or string array to convert.
 * @returns Array of strings split from the input.
 */
export function toStringArray(value: string | string[]): string[] {
    if (value) {
        let result: string[];

        if (typeof value === "string") {
            result = value.split(",");
        } else {
            result = <string[]>value;
        }

        return trim(result);
    }

    return [];
}
