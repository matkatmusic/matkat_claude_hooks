// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getPythonCommand } from "./debtPython.ts";

interface CheckerMessage {
    line: number;
    message: string;
}

export function listPythonFileNames(): string[] {
    const pythonFileNames: string[] = [];
    for (const fileName of readdirSync(import.meta.dirname)) {
        const isPythonFileName = fileName.endsWith(".py");
        if (isPythonFileName)
            pythonFileNames.push(fileName);
    }
    return pythonFileNames;
}

function buildCheckerRequest(filePath: string, isTestFile: boolean): string {
    const { FUNCTION_VERBS } = require("./eslint.config.js");
    const allowedNamesText = readFileSync(resolve(import.meta.dirname, "allowedNames.json"), "utf8");
    const allowedNames = JSON.parse(allowedNamesText).python;
    return JSON.stringify({ file: filePath, functionVerbs: FUNCTION_VERBS, allowedNames, maxFunctionLines: 15, isTestFile });
}

export function getSelfCheckMessages(fileName: string, isTestFile: boolean): string[] {
    const [command, ...commandArguments] = getPythonCommand();
    const checkerPath = resolve(import.meta.dirname, "checkPythonDebt.py");
    const input = buildCheckerRequest(resolve(import.meta.dirname, fileName), isTestFile);
    const result = spawnSync(command, [...commandArguments, "-B", checkerPath], { cwd: import.meta.dirname, encoding: "utf8", input });
    assert.equal(result.status, 0, result.stderr);
    const checkerMessages: CheckerMessage[] = JSON.parse(result.stdout).messages;
    const selfCheckMessages: string[] = [];
    for (const checkerMessage of checkerMessages)
        selfCheckMessages.push(`${fileName}:${checkerMessage.line} ${checkerMessage.message}`);
    return selfCheckMessages;
}
