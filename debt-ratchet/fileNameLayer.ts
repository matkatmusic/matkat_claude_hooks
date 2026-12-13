// First debt layer: runs only the file name rule, changes no file.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { ESLint } from "eslint";
import { buildLedger } from "./debtCompute.ts";
import type { EslintMessage } from "./debtEslint.ts";
import { isPythonFile } from "./debtPython.ts";
import { isGoodPythonFileName } from "./debtPythonTestFile.ts";
import { getDispatcherDirectory, getValues, readSettings } from "../shared/settings.ts";
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";

function createFileNameLinter(repoRoot: string): ESLint {
    return new ESLint({
        cwd: repoRoot,
        overrideConfigFile: resolve(import.meta.dirname, "eslint.config.js"),
        // A disable comment on line 1 would hide a bad file name from the log.
        overrideConfig: { linterOptions: { noInlineConfig: true } },
        warnIgnored: false,
        ruleFilter: ({ ruleId }) => ruleId === "check-file/filename-naming-convention",
    });
}

function addDetail(log: DebtLog, filePath: string, messages: EslintMessage[]): void {
    const eslintLines: number[] = [];
    for (const message of messages)
        eslintLines.push(message.line);
    const text = readFileSync(filePath, "utf8").trimEnd();
    const lineCount = text.split("\n").length;
    log.details[filePath] = { eslintLines, eslintMessages: messages, longCommentLines: [], lineCount, missingTest: false };
}

// A parse error has no ruleId, so it is not a file name item.
function listRuleMessages(result: ESLint.LintResult): EslintMessage[] {
    const messages: EslintMessage[] = [];
    for (const message of result.messages) {
        const isRuleMessage = message.ruleId !== null;
        if (isRuleMessage)
            messages.push({ line: message.line, column: message.column, message: message.message });
    }
    return messages;
}

function listTsPaths(filePaths: string[]): string[] {
    const tsPaths: string[] = [];
    for (const filePath of filePaths) {
        const isTsFile = filePath.endsWith(".ts");
        if (isTsFile)
            tsPaths.push(filePath);
    }
    return tsPaths;
}

function createNameLog(results: ESLint.LintResult[]): DebtLog {
    const log: DebtLog = { files: {}, total: 0, details: {}, exportedFunctionsToRename: [], isFileNameLayer: true };
    for (const result of results) {
        const messages = listRuleMessages(result);
        const hasMessages = messages.length > 0;
        if (hasMessages) {
            log.files[result.filePath] = messages.length;
            addDetail(log, result.filePath, messages);
        }
    }
    log.total = buildLedger(log.files).total;
    return log;
}

function addPythonFileNames(log: DebtLog, filePaths: string[]): void {
    for (const filePath of filePaths) {
        const isPython = isPythonFile(filePath);
        if (!isPython)
            continue;
        const fileName = basename(filePath);
        const isGoodName = isGoodPythonFileName(fileName);
        if (isGoodName)
            continue;
        log.files[filePath] = 1;
        addDetail(log, filePath, [{ line: 1, column: 1, message: `The filename "${fileName}" does not match the "CAMEL_CASE" pattern` }]);
    }
}

function writeNameLog(log: DebtLog, repoRoot: string): void {
    const settings = readSettings(getDispatcherDirectory());
    const logFolder = getValues(settings, "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    mkdirSync(logFolder, { recursive: true });
    const logPath = `${logFolder}/repo-${basename(repoRoot)}.json`;
    writeFileSync(logPath, JSON.stringify(log, null, 2));
    console.log(`${log.total} file name(s) break the naming rule. No other check ran. Rename them with /clear-debt-ratchet, then run /debt-ratchet again.`);
    console.log(Object.keys(log.files).join("\n"));
    console.log(`Debt log written: ${logPath}`);
}

// Writes the file name log and returns true when a file name is bad.
export async function writeFileNameLayer(filePaths: string[], repoRoot: string): Promise<boolean> {
    const log = await buildFileNameLog(filePaths, repoRoot);
    if (log === undefined)
        return false;
    writeNameLog(log, repoRoot);
    return true;
}

// Returns undefined when every file name is good.
export async function buildFileNameLog(filePaths: string[], repoRoot: string): Promise<DebtLog | undefined> {
    const tsPaths = listTsPaths(filePaths);
    // The linter takes an empty list as "every file".
    const hasTsPaths = tsPaths.length > 0;
    // if (!hasTsPaths)
    //     return undefined;
    // const results = await createFileNameLinter(repoRoot).lintFiles(tsPaths);
    let results: ESLint.LintResult[] = [];
    if (hasTsPaths)
        results = await createFileNameLinter(repoRoot).lintFiles(tsPaths);
    const log = createNameLog(results);
    addPythonFileNames(log, filePaths);
    log.total = buildLedger(log.files).total;
    const hasBadNames = log.total > 0;
    return hasBadNames ? log : undefined;
}
