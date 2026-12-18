import * as assert from "assert";
import * as ccp from "cocopa";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import {
    ArduinoGccParser,
    IArduinoGccResult,
    preprocessGccCompilerCommand,
    readSketchCompileCommand,
    resolveCppStandard,
    ResponseFileReader,
} from "../src/arduino/compilerCommandParser";

suite("Arduino: GCC compiler command parser", () => {

    test("expands nested response files and resolves prefixed include paths", () => {
        const cwd = path.resolve("test", "resources", "compiler-command");
        const mainFlags = path.join(cwd, "flags", "all");
        const defines = path.join(cwd, "flags", "defines");
        const includes = path.join(cwd, "flags", "includes");
        const cppFlags = path.join(cwd, "flags", "cpp_flags");
        const sdkInclude = path.join(cwd, "SDK Root", "include") + "/";
        const directInclude = path.join(cwd, "Direct Include");
        const systemInclude = path.join(cwd, "System Include");

        const files = new Map<string, string>([
            [mainFlags, [
                `@"${defines}"`,
                `-iprefix "${sdkInclude}"`,
                `@"${includes}"`,
                `@"${cppFlags}"`,
                `-I "${directInclude}"`,
                `-isystem "${systemInclude}"`,
            ].join(" ")],
            [defines, "-DIDF_VER=\\\"v5.5.5\\\" -DESP_PLATFORM"],
            [includes, [
                "-iwithprefixbefore freertos/config/include",
                "-iwithprefixbefore \"component with spaces/include\"",
            ].join(" ")],
            [cppFlags, "-std=gnu++2b -fexceptions -std=gnu++2a"],
        ]);
        const readResponseFile: ResponseFileReader = (filePath) => {
            const content = files.get(path.normalize(filePath));
            if (content === undefined) {
                throw new Error(`Unexpected response file: ${filePath}`);
            }
            return content;
        };

        const compiler = path.join(cwd, "Tool Chain", "xtensa-esp32s3-elf-g++");
        const result = preprocessGccCompilerCommand(
            `"${compiler}" @"${mainFlags}" -c sketch.ino.cpp`,
            cwd,
            readResponseFile,
        );

        assert.equal(result.command.includes("@"), false);
        assert.equal(result.arguments.includes(`-I${path.join(sdkInclude, "freertos/config/include")}`), true);
        assert.equal(result.arguments.includes(`-I${path.join(sdkInclude, "component with spaces/include")}`), true);
        assert.equal(result.arguments.includes(`-I${directInclude}`), true);
        assert.equal(result.arguments.includes(`-I${systemInclude}`), true);
        assert.equal(result.arguments.includes("-DIDF_VER=\"v5.5.5\""), true);
        assert.equal(result.cppStandard, "gnu++20");
    });

    test("uses the last C++ standard option and preserves the GNU dialect", () => {
        assert.equal(resolveCppStandard(["-std=gnu++2b", "-std=gnu++2a"]), "gnu++20");
        assert.equal(resolveCppStandard(["-std=gnu++2b", "-std=gnu++17"]), "gnu++17");
        assert.equal(resolveCppStandard(["-std=c++2b"]), "c++23");
        assert.equal(resolveCppStandard(["-std=gnu++2c"]), "gnu++26");
        assert.equal(resolveCppStandard(["-Wall"]), undefined);
    });

    test("passes expanded arguments through the CoCoPa runner", () => {
        const cwd = path.resolve("test", "resources", "compiler-command");
        const responseFile = path.join(cwd, "compiler.flags");
        const sdkInclude = path.join(cwd, "sdk", "include") + "/";
        const readResponseFile: ResponseFileReader = (filePath) => {
            assert.equal(path.normalize(filePath), responseFile);
            return [
                `-iprefix "${sdkInclude}"`,
                "-iwithprefixbefore freertos/include",
                "-DARDUINO_ARCH_ESP32",
                "-std=gnu++2a",
            ].join(" ");
        };
        const parser = new ArduinoGccParser(
            ccp.getTriggerForArduinoGcc("sketch.ino"),
            cwd,
            readResponseFile,
        );
        parser.infoParser.enabled = false;
        const runner = new ccp.Runner([parser]);
        const compiler = path.join(cwd, "toolchain", "xtensa-esp32-elf-g++");

        runner.parse(
            [
                `"${compiler}"`,
                `@"${responseFile}"`,
                `-c "${path.join(cwd, "sketch.ino.cpp")}"`,
                `-o "${path.join(cwd, "sketch.ino.cpp.o")}"`,
            ].join(" "),
        );

        const result = runner.result as IArduinoGccResult;
        assert.ok(result);
        assert.deepEqual(result.includes, [path.join(sdkInclude, "freertos/include")]);
        assert.equal(result.defines.includes("ARDUINO_ARCH_ESP32"), true);
        assert.equal(result.options.includes("-std=gnu++2a"), true);
        assert.equal(result.effectiveCppStandard, "gnu++20");
    });

    test("keeps unreadable response files and prevents recursive expansion loops", () => {
        const cwd = path.resolve("test", "resources", "compiler-command");
        const first = path.join(cwd, "first.flags");
        const second = path.join(cwd, "second.flags");
        const missing = path.join(cwd, "missing.flags");
        const files = new Map<string, string>([
            [first, `@"${second}" -DFIRST`],
            [second, `@"${first}" -DSECOND`],
        ]);
        const readResponseFile: ResponseFileReader = (filePath) => {
            const content = files.get(path.normalize(filePath));
            if (content === undefined) {
                throw new Error("File not found");
            }
            return content;
        };

        const result = preprocessGccCompilerCommand(
            `xtensa-esp32-elf-g++ @"${first}" @"${missing}" sketch.ino.cpp`,
            cwd,
            readResponseFile,
        );

        assert.equal(result.command.includes("-DFIRST"), true);
        assert.equal(result.command.includes("-DSECOND"), true);
        assert.equal(result.command.includes(`@${first}`), true);
        assert.equal(result.command.includes(`@${missing}`), true);
    });

    // Ajout local : sans fichier de réponse (cas AVR), le résultat doit rester celui
    // de cocopa seul, chemins Windows à barres obliques inverses compris.
    test("gives the same result as plain CoCoPa on an AVR command without response files", () => {
        const line = [
            "\"C:\\Users\\Eleve\\AppData\\Local\\Arduino15\\packages\\arduino\\tools\\avr-gcc\\7.3.0-atmel3.6.1-arduino7\\bin\\avr-g++\"",
            "-c -g -Os -w -std=gnu++11 -fpermissive -fno-exceptions -ffunction-sections -fdata-sections",
            "-fno-threadsafe-statics -Wno-error=narrowing -MMD -flto -mmcu=atmega328p -DF_CPU=16000000L",
            "-DARDUINO=10607 -DARDUINO_AVR_UNO -DARDUINO_ARCH_AVR \"-DARDUINO_BOARD=\\\"AVR_UNO\\\"\"",
            "\"-IC:\\Users\\Eleve\\AppData\\Local\\Arduino15\\packages\\arduino\\hardware\\avr\\1.8.6\\cores\\arduino\"",
            "\"-IC:\\Users\\Eleve\\AppData\\Local\\Arduino15\\packages\\arduino\\hardware\\avr\\1.8.6\\variants\\standard\"",
            "\"C:\\Users\\Eleve\\AppData\\Local\\Temp\\arduino\\sketches\\ABC\\sketch\\Blink.ino.cpp\"",
            "-o \"C:\\Users\\Eleve\\AppData\\Local\\Temp\\arduino\\sketches\\ABC\\sketch\\Blink.ino.cpp.o\"",
        ].join(" ");
        const run = (parser: ccp.ParserGcc) => {
            parser.infoParser.enabled = false;
            const runner = new ccp.Runner([parser]);
            runner.parse(line);
            return runner.result as IArduinoGccResult;
        };
        const trigger = ccp.getTriggerForArduinoGcc("Blink.ino");
        const plain = run(new ccp.ParserGcc(trigger));
        const ours = run(new ArduinoGccParser(trigger, "C:\\"));

        assert.ok(plain && ours);
        assert.equal(ours.compiler, plain.compiler);
        assert.deepEqual(ours.defines, plain.defines);
        assert.deepEqual(ours.includes.map((p) => path.normalize(p)), plain.includes.map((p) => path.normalize(p)));
        assert.deepEqual(ours.options, plain.options);
        assert.equal(ours.effectiveCppStandard, "gnu++11");
        assert.deepEqual(ours.forcedIncludes, []);
    });

    test("collects forced includes without losing ordinary compiler options", () => {
        const cwd = path.resolve("test", "resources", "compiler-command");
        const forcedHeader = path.join(cwd, "Generated Config.h");
        const result = preprocessGccCompilerCommand(
            `g++ -include "${forcedHeader}" --sysroot "${cwd}" -Wall sketch.ino.cpp`,
            cwd,
        );

        assert.deepEqual(result.forcedIncludes, [forcedHeader]);
        assert.equal(result.command.includes(`--sysroot=${cwd}`), true);
        assert.equal(result.command.includes("-Wall"), true);
    });

    // Fork communautaire, PR #99 : analyse en base seule.
    test("reads the sketch's compile command from compile_commands.json for the CoCoPa runner", () => {
        const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), "vscode-arduino-build "));
        try {
            const sdkInclude = path.join(buildDir, "sdk", "include") + "/";
            const compiler = path.join(buildDir, "Tool Chain", "xtensa-esp32s3-elf-g++");
            const entry = (file: string) => ({
                arguments: [
                    compiler,
                    "-DMBEDTLS_CONFIG_FILE=\"mbedtls/esp_config.h\"",
                    "-iprefix", sdkInclude,
                    "-iwithprefixbefore", "freertos/include",
                    "-std=gnu++11",
                    "-c", file,
                    "-o", `${file}.o`,
                ],
                directory: buildDir,
                file,
            });
            fs.writeFileSync(path.join(buildDir, "compile_commands.json"), JSON.stringify([
                entry(path.join(buildDir, "core", "main.cpp")),
                entry(path.join(buildDir, "sketch", "MySketch.ino.cpp")),
            ]));

            const command = readSketchCompileCommand(buildDir, path.join("MySketch", "MySketch.ino"));
            assert.ok(command);
            const parser = new ArduinoGccParser(ccp.getTriggerForArduinoGcc("MySketch.ino"), buildDir);
            parser.infoParser.enabled = false;
            const runner = new ccp.Runner([parser]);
            runner.parse(command);

            const result = runner.result as IArduinoGccResult;
            assert.ok(result);
            assert.deepEqual(result.includes, [path.join(sdkInclude, "freertos/include")]);
            assert.equal(result.defines.includes("MBEDTLS_CONFIG_FILE=\"mbedtls/esp_config.h\""), true);
            assert.equal(result.effectiveCppStandard, "gnu++11");

            assert.equal(readSketchCompileCommand(buildDir, path.join("Other", "Other.ino")), undefined);
            assert.equal(readSketchCompileCommand(path.join(buildDir, "missing"), "MySketch.ino"), undefined);
        } finally {
            fs.rmSync(buildDir, { recursive: true, force: true });
        }
    });

    // Fork communautaire, PR #180 : objet du croquis repris du cache, aucune ligne de
    // compilateur dans la sortie ; la commande se relit dans la base.
    test("falls back to compile_commands.json for UNO R4 WiFi cached sketch builds", () => {
        const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vscode-arduino-cached-"));
        try {
            const buildDir = path.join(tempDir, "cache", "4B829146");
            const platformDir = path.join(tempDir, "hardware", "renesas_uno", "1.6.0");
            const variantDir = path.join(platformDir, "variants", "UNOWIFIR4");
            const fspIncDir = path.join(variantDir, "includes", "ra", "fsp", "inc");
            fs.mkdirSync(path.join(buildDir, "sketch"), { recursive: true });
            fs.mkdirSync(fspIncDir, { recursive: true });

            const includesFile = path.join(variantDir, "includes.txt");
            const definesFile = path.join(variantDir, "defines.txt");
            fs.writeFileSync(includesFile, "-iwithprefixbefore/variants/UNOWIFIR4/includes/ra/fsp/inc\n");
            fs.writeFileSync(definesFile, "-D_RA_CORE=CM4\n-D_RENESAS_RA_\n");

            const sketchCpp = path.join(buildDir, "sketch", "report.ino.cpp");
            fs.writeFileSync(path.join(buildDir, "compile_commands.json"), JSON.stringify([
                {
                    arguments: [
                        path.join(tempDir, "tools", "arm-none-eabi-g++"),
                        "-c",
                        "-std=gnu++17",
                        "-DARDUINO_UNOR4_WIFI",
                        `@${definesFile}`,
                        `-iprefix${platformDir}`,
                        `@${includesFile}`,
                        sketchCpp,
                        "-o",
                        `${sketchCpp}.o`,
                    ],
                    directory: tempDir,
                    file: sketchCpp,
                },
            ]));

            const parser = new ArduinoGccParser(ccp.getTriggerForArduinoGcc("report.ino"), tempDir);
            parser.infoParser.enabled = false;
            const runner = new ccp.Runner([parser]);
            const callback = runner.callback();

            callback(`Using previously compiled file: ${sketchCpp}.o\n`);
            assert.equal(runner.result, undefined);

            const command = readSketchCompileCommand(buildDir, "report.ino");
            assert.ok(command);
            callback(command);

            const result = runner.result as IArduinoGccResult;
            assert.ok(result);
            assert.deepEqual(result.includes, [fspIncDir]);
            assert.equal(result.defines.includes("_RA_CORE=CM4"), true);
            assert.equal(result.defines.includes("_RENESAS_RA_"), true);
            assert.equal(result.effectiveCppStandard, "gnu++17");
        } finally {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    });
});
