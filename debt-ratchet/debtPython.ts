import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { listEslintMessages, listMisnamedFunctionNames, type EslintMessage } from "./debtEslint.ts";
import { isPythonTestFile } from "./debtPythonTestFile.ts";

interface PythonStyleRules { FUNCTION_VERBS: string[]; MAX_FUNCTION_LINES: number }

interface CheckerResult { source: string; messages: { line: number; column: number; endColumn: number; message: string }[] }

export function getPythonCommand(): string[] {
    return ["uv", "run", "--no-project", "--managed-python", "--python", "3.13", "python"];
}

export function isPythonFile(filePath: string): boolean {
    return filePath.endsWith(".py");
}

export function getRuffConfig(): string {
    return resolve(import.meta.dirname, "ruff.toml");
}

export function executeRuff(ruffArguments: string[], repoRoot: string): SpawnSyncReturns<string> {
    const result = spawnSync("ruff", ruffArguments, { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    return result;
}

export function listRuffMessages(realFilePath: string, repoRoot: string): EslintMessage[] {
    const result = executeRuff(["check", "--config", getRuffConfig(), "--no-cache", "--no-fix", "--output-format", "json", realFilePath], repoRoot);
    const entries: { code: string; message: string; location: { row: number; column: number } }[] = JSON.parse(result.stdout);
    const ruffMessages: EslintMessage[] = [];
    for (const entry of entries)
        ruffMessages.push({ line: entry.location.row, column: entry.location.column, message: `${entry.code} ${entry.message}` });
    return ruffMessages;
}

function containsUnreadableFileCode(entries: { code: string }[]): boolean {
    for (const entry of entries) {
        if (entry.code === "invalid-syntax")
            return true;
        if (entry.code === "E902")
            return true;
    }
    return false;
}

export function applyRuffFix(realFilePath: string, repoRoot: string): boolean {
    const textBefore = readFileSync(realFilePath, "utf8");
    const fixResult = executeRuff(["check", "--config", getRuffConfig(), "--no-cache", "--fix", "--output-format", "json", realFilePath], repoRoot);
    const isUnreadable = containsUnreadableFileCode(JSON.parse(fixResult.stdout));
    if (!isUnreadable) {
        const formatResult = executeRuff(["format", "--config", getRuffConfig(), "--no-cache", realFilePath], repoRoot);
        if (formatResult.status !== 0)
            throw new Error(formatResult.stderr);
    }
    return textBefore !== readFileSync(realFilePath, "utf8");
}

function loadPythonStyleRules(): PythonStyleRules {
    return require("./eslint.config.js");
}

export function listUnparsedPythonPaths(filePaths: string[]): string[] {
    // ruff with no path checks the whole folder
    if (filePaths.length === 0)
        return [];
    const result = executeRuff(["check", "--config", getRuffConfig(), "--no-cache", "--no-fix", "--select", "E9", "--output-format", "json", ...filePaths], import.meta.dirname);
    const entries: { code: string; filename: string }[] = JSON.parse(result.stdout);
    const unparsedPaths = new Set<string>();
    for (const entry of entries) {
        const isUnreadable = containsUnreadableFileCode([entry]);
        if (isUnreadable)
            unparsedPaths.add(entry.filename);
    }
    return [...unparsedPaths];
}

function readCheckerResult(realFilePath: string): CheckerResult {
    const [command, ...commandArguments] = getPythonCommand();
    const rules = loadPythonStyleRules();
    const allowedNames = JSON.parse(readFileSync(resolve(import.meta.dirname, "allowedNames.json"), "utf8")).python;
    const request = { file: realFilePath, functionVerbs: rules.FUNCTION_VERBS, allowedNames, maxFunctionLines: rules.MAX_FUNCTION_LINES, isTestFile: isPythonTestFile(realFilePath) };
    // this cwd keeps the uv settings of the target project out
    const result = spawnSync(command, [...commandArguments, resolve(import.meta.dirname, "checkPythonDebt.py")], { cwd: import.meta.dirname, encoding: "utf8", input: JSON.stringify(request), maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    if (result.status !== 0)
        throw new Error(result.stderr);
    return JSON.parse(result.stdout);
}

export function countPythonMessages(realFilePath: string, repoRoot: string): { count: number; lines: number[]; misnamedFunctionNames: string[]; eslintMessages: EslintMessage[] } {
    const ruffMessages = listRuffMessages(realFilePath, repoRoot);
    let misnamedFunctionNames: string[] = [];
    let eslintMessages = ruffMessages;
    const unparsedPaths = listUnparsedPythonPaths([realFilePath]);
    if (unparsedPaths.length === 0) {
        const fileResult = { filePath: realFilePath, ...readCheckerResult(realFilePath) };
        misnamedFunctionNames = listMisnamedFunctionNames(fileResult);
        eslintMessages = [...listEslintMessages(fileResult), ...ruffMessages];
    }
    const lines: number[] = [];
    for (const message of eslintMessages)
        lines.push(message.line);
    return { count: lines.length, lines, misnamedFunctionNames, eslintMessages };
}
