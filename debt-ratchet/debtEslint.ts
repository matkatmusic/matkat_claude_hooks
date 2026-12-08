import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

export function getEslintBin(): string {
    return resolve(import.meta.dirname, "..", "node_modules", ".bin", "eslint");
}

export function getEslintConfig(): string {
    return resolve(import.meta.dirname, "eslint.config.js");
}

export interface EslintMessage {
    line: number;
    column: number;
    message: string;
}

interface EslintFileResult { filePath: string; source?: string; messages: { line: number; column: number; endColumn: number; message: string }[] }

// eslint ends a line at each of these, and its columns do not count a byte order mark.
export function getEslintLineEnd(): RegExp {
    return /\r\n|\r|\n|\u{2028}|\u{2029}/u;
}

function getByteOrderMark(): RegExp {
    return /^\u{feff}/u;
}

export function listMisnamedFunctionNames(fileResult: EslintFileResult): string[] {
    const names: string[] = [];
    for (const message of fileResult.messages) {
        const isMisnamedFunction = message.message.startsWith("Function names need a verb");
        if (!isMisnamedFunction)
            continue;
        // The message points at the name, and eslint gives the linted source with each file that has messages.
        const sourceLine = fileResult.source!.replace(getByteOrderMark(), "").split(getEslintLineEnd())[message.line - 1];
        names.push(sourceLine.slice(message.column - 1, message.endColumn - 1));
    }
    return names;
}

export function listEslintMessages(fileResult: EslintFileResult): EslintMessage[] {
    const eslintMessages: EslintMessage[] = [];
    for (const message of fileResult.messages)
        eslintMessages.push({ line: message.line, column: message.column, message: message.message });
    return eslintMessages;
}

function readEslintReport(args: string[], cwd: string, input?: string): EslintFileResult[] {
    const result = spawnSync(getEslintBin(), ["--config", getEslintConfig(), ...args], { cwd, encoding: "utf8", input, maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    return JSON.parse(result.stdout);
}

export function countEslintMessages(args: string[], cwd: string, input?: string): { count: number; lines: number[]; misnamedFunctionNames: string[]; eslintMessages: EslintMessage[] } {
    const report = readEslintReport(args, cwd, input);
    const lines: number[] = [];
    const misnamedFunctionNames: string[] = [];
    const eslintMessages: EslintMessage[] = [];
    for (let i = 0; i < report.length; i++) {
        const messages = report[i].messages;
        for (let j = 0; j < messages.length; j++) {
            lines.push(messages[j].line);
        }
        misnamedFunctionNames.push(...listMisnamedFunctionNames(report[i]));
        eslintMessages.push(...listEslintMessages(report[i]));
    }
    return { count: lines.length, lines, misnamedFunctionNames, eslintMessages };
}
