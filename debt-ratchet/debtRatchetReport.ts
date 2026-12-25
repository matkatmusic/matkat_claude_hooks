#!/usr/bin/env bun
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { writeFileNameLayer } from "./fileNameLayer.ts";
import { addHiddenNameLines, DebtOrder, readDebtOrderFlag, sortDebtDetails } from "./debtOrder.ts";
import { basename } from "node:path";
import { buildLedger, isLongFileWithEnoughDebt, type FileDebt } from "./debtCompute.ts";
import { computeDebtForFiles } from "./debtComputeBatchPart2.ts";
import { addSameNameDebts } from "./debtRatchetSameName.ts";
import { addSameFunctionNameDebts, listStaleTwinEntries } from "./debtSameFunctionName.ts";
import type { EslintMessage } from "./debtEslint.ts";
import { listFilesToScan, executeGit } from "./debtRatchetReportScan.ts";
import { isPythonFile } from "./debtPython.ts";
import { listParsedFiles, listTopLevelPythonNames } from "./listParsedFiles.ts";
import { applyReflowToFile } from "../comment-length-limiter/reflowComments.ts";
import { listOverCapLines } from "../comment-length-limiter/reflowReport.ts";
import { getDispatcherDirectory, getValues, readSettings } from "../shared/settings.ts";
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
// On-demand, non-blocking debt report: unlike the Stop hook, never blocks the turn.

interface RepoDebtReport {
    overLimitFiles: string[];
    debtLines: string[];
    fileDebtCounts: Record<string, number>;
    details: DebtLog["details"];
    exportedFunctionsToRename: { path: string; functionName: string }[];
}

function isNameExported(source: string, exportList: string[], name: string): boolean {
    const escapedName = name.replaceAll("$", "\\$");
    // The export list holds only "default" for a default export, so the source gives the name.
    const defaultExport = new RegExp(`^export default (async )?(function\\*? )?${escapedName}(?![\\w$])`, "m");
    const isNamedExport = exportList.includes(name);
    const isDefaultExport = defaultExport.test(source);
    return isNamedExport || isDefaultExport;
}

// Not covered: `export { x as y }`, and methods of an exported class.
function listTypeScriptExportedNames(source: string, names: string[]): string[] {
    const exportList = new Bun.Transpiler({ loader: "ts" }).scan(source).exports;
    const exportedNames: string[] = [];
    for (const name of names) {
        const isExported = isNameExported(source, exportList, name);
        if (isExported)
            exportedNames.push(name);
    }
    return exportedNames;
}

export function listExportedNames(filePath: string, names: string[]): string[] {
    const hasNames = names.length > 0;
    if (!hasNames)
        return [];
    const source = readFileSync(filePath, "utf8");
    const isPython = isPythonFile(filePath);
    if (isPython)
        return listTopLevelPythonNames(source, names);
    return listTypeScriptExportedNames(source, names);
}

function buildDebtLine(filePath: string, printedLines: number[]): string {
    const sedAddresses: string[] = [];
    for (let j = 0; j < printedLines.length; j++)
        sedAddresses.push(`${printedLines[j]}p`);
    return `${filePath}: lines ${printedLines.join(",")}  show: nl -ba '${filePath}' | sed -n '${sedAddresses.join(";")}'`;
}

function addFileDebt(report: RepoDebtReport, filePath: string, debt: FileDebt, maxFileLines: number, shouldFix: boolean): void {
    const runs = applyReflowToFile(filePath, shouldFix);
    const longCommentLines = listOverCapLines({ path: filePath, runs }).lines;
    const fileDebtCount = debt.current + longCommentLines.length;
    report.fileDebtCounts[filePath] = fileDebtCount;
    report.details[filePath] = { eslintLines: debt.lines, eslintMessages: debt.eslintMessages, longCommentLines, lineCount: debt.lineCount, missingTest: debt.missingTest };
    const isOverLineLimit = isLongFileWithEnoughDebt(debt.lineCount, fileDebtCount, maxFileLines, 0);
    if (isOverLineLimit)
        report.overLimitFiles.push(filePath);
    const hasDebt = fileDebtCount > 0;
    if (hasDebt)
        report.debtLines.push(buildDebtLine(debt.file, [...debt.lines, ...longCommentLines]));
}

// lineCount 0: a file that does not parse cannot be split before its repair.
function addParseDebt(report: RepoDebtReport, filePath: string): void {
    const message = { line: 1, column: 1, message: "invalid-syntax the file does not parse" };
    report.fileDebtCounts[filePath] = 1;
    report.details[filePath] = { eslintLines: [1], eslintMessages: [message], longCommentLines: [], lineCount: 0, missingTest: false };
    report.debtLines.push(buildDebtLine(filePath, [1]));
}

function computeRepoDebts(repoRoot: string, files: string[], shouldFix: boolean): (FileDebt | undefined)[] {
    for (let i = 0; i < files.length; i++)
        applyReflowToFile(files[i], shouldFix);
    const debts = computeDebtForFiles(files, shouldFix);
    addSameNameDebts(repoRoot, files, debts);
    addSameFunctionNameDebts(files, debts);
    return debts;
}

// shouldFix false: no file of the repo changes.
function collectRepoDebt(repoRoot: string, files: string[], maxFileLines: number, shouldFix: boolean): RepoDebtReport {
    const parsedFiles = listParsedFiles(files);
    const report: RepoDebtReport = { overLimitFiles: [], debtLines: [], fileDebtCounts: {}, details: {}, exportedFunctionsToRename: [] };
    // const debts = computeRepoDebts(repoRoot, files, shouldFix);
    const debts = computeRepoDebts(repoRoot, parsedFiles, shouldFix);
    // for (let i = 0; i < files.length; i++) {
    for (let i = 0; i < parsedFiles.length; i++) {
        const debt = debts[i];
        if (debt === undefined)
            continue;
        // for (const functionName of listExportedNames(files[i], debt.misnamedFunctionNames!))
        for (const functionName of listExportedNames(parsedFiles[i], debt.misnamedFunctionNames!))
            // report.exportedFunctionsToRename.push({ path: files[i], functionName });
            report.exportedFunctionsToRename.push({ path: parsedFiles[i], functionName });
        // addFileDebt(report, files[i], debt, maxFileLines, shouldFix);
        addFileDebt(report, parsedFiles[i], debt, maxFileLines, shouldFix);
    }
    addScanProblemDebts(report, files, parsedFiles);
    return report;
}

// every stale entry of one exceptions file goes into that file's one debt line
function addStaleTwinDebts(report: RepoDebtReport, files: string[]): void {
    const messagesByPath = new Map<string, EslintMessage[]>();
    for (const { exceptionsPath, message } of listStaleTwinEntries(files)) {
        const messages = messagesByPath.get(exceptionsPath) ?? [];
        messages.push({ line: 1, column: 1, message });
        messagesByPath.set(exceptionsPath, messages);
    }
    for (const [exceptionsPath, messages] of messagesByPath)
        addExceptionsFileDebt(report, exceptionsPath, messages);
}

function addExceptionsFileDebt(report: RepoDebtReport, exceptionsPath: string, messages: EslintMessage[]): void {
    const lines: number[] = [];
    for (const message of messages)
        lines.push(message.line);
    report.fileDebtCounts[exceptionsPath] = messages.length;
    report.details[exceptionsPath] = { eslintLines: lines, eslintMessages: messages, longCommentLines: [], lineCount: 0, missingTest: false };
    report.debtLines.push(buildDebtLine(exceptionsPath, lines));
}

// the problems that no single file check finds
function addScanProblemDebts(report: RepoDebtReport, files: string[], parsedFiles: string[]): void {
    addUnparsedDebts(report, files, parsedFiles);
    addStaleTwinDebts(report, parsedFiles);
}

function addUnparsedDebts(report: RepoDebtReport, files: string[], parsedFiles: string[]): void {
    for (const filePath of files) {
        const isParsed = parsedFiles.includes(filePath);
        if (!isParsed)
            addParseDebt(report, filePath);
    }
}

function writeDebtLog(repoRoot: string, ledger: ReturnType<typeof buildLedger>, report: RepoDebtReport): string {
    const logFolder = getValues(readSettings(getDispatcherDirectory()), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    mkdirSync(logFolder, { recursive: true });
    const logPath = `${logFolder}/repo-${basename(repoRoot)}.json`;
    const { details, exportedFunctionsToRename } = report;
    writeFileSync(logPath, JSON.stringify({ ...ledger, details, exportedFunctionsToRename }, null, 2));
    return logPath;
}

function printDebtReport(total: number, report: RepoDebtReport, maxFileLines: number, logPath: string): void {
    const hasOverLimitFiles = report.overLimitFiles.length > 0;
    if (total === 0) {
        if (!hasOverLimitFiles)
            console.log("No style debt found across the repo.");
    }
    else {
        console.log(`Style debt exists: ${total} flagged line(s) across ${report.debtLines.length} file(s). Not urgent, address when convenient.`);
        console.log(report.debtLines.join("\n"));
    }
    if (hasOverLimitFiles)
        console.log(`Files over the ${maxFileLines}-line limit: ${report.overLimitFiles.join(", ")}`);
    console.log(`Debt log written: ${logPath}`);
}

async function writeNameLayerUnlessSkipped(files: string[], repoRoot: string, isAllDebt: boolean): Promise<boolean> {
    const isSkippingNameLayer = isAllDebt || process.argv.includes("--skip-file-names");
    return !isSkippingNameLayer && await writeFileNameLayer(files, repoRoot);
}

async function addHiddenNameDebt(report: RepoDebtReport, files: string[], repoRoot: string): Promise<void> {
    for (const path of await addHiddenNameLines(report.details, files, repoRoot)) {
        if (report.fileDebtCounts[path] === 0)
            report.debtLines.push(buildDebtLine(path, [1]));
        report.fileDebtCounts[path] += 1;
    }
    sortDebtDetails(report.details);
}

async function main(): Promise<void> {
    const repoRoot = executeGit(["rev-parse", "--show-toplevel"], process.cwd()).trim();
    const files = listFilesToScan(repoRoot);
    // File names come first: while one is bad, no other check runs and no file changes.
    // const hasBadFileNames = await writeFileNameLayer(files, repoRoot);
    // The clear-debt-ratchet loop skips the name check when each bad name is stuck.
    // const hasBadFileNames = process.argv[2] !== "--skip-file-names" && await writeFileNameLayer(files, repoRoot);
    // const hasBadFileNames = !process.argv.includes("--skip-file-names") && await writeFileNameLayer(files, repoRoot);
    const isAllDebt = readDebtOrderFlag(process.argv) === DebtOrder.AllDebt;
    const hasBadFileNames = await writeNameLayerUnlessSkipped(files, repoRoot, isAllDebt);
    if (hasBadFileNames)
        process.exit(0);
    const maxFileLines = Number(getValues(readSettings(getDispatcherDirectory()), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES);
    // const report = collectRepoDebt(repoRoot, files, maxFileLines, process.argv[2] !== "--read-only");
    const report = collectRepoDebt(repoRoot, files, maxFileLines, !process.argv.includes("--read-only"));
    if (isAllDebt)
        await addHiddenNameDebt(report, files, repoRoot);
    const ledger = buildLedger(report.fileDebtCounts);
    const logPath = writeDebtLog(repoRoot, ledger, report);
    printDebtReport(ledger.total, report, maxFileLines, logPath);
}

if (import.meta.main) {
    main();
}
