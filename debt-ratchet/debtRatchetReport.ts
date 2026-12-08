#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { writeFileNameLayer } from "./fileNameLayer.ts";
import { basename, resolve } from "node:path";
import { buildLedger, isLongFileWithEnoughDebt, type FileDebt } from "./debtCompute.ts";
import { computeDebtForFiles } from "./debtComputeBatch.ts";
import { applyReflowToFile } from "../comment-length-limiter/reflowComments.ts";
import { listOverCapLines } from "../comment-length-limiter/reflowReport.ts";
import { DISPATCHER_DIR, getValues, readSettings } from "../shared/settings.ts";
import { filterUniqueDebtCheckedFiles } from "../shared/debtFiles.ts";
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
function listExportedNames(filePath: string, names: string[]): string[] {
    const hasNames = names.length > 0;
    if (!hasNames)
        return [];
    const source = readFileSync(filePath, "utf8");
    const exportList = new Bun.Transpiler({ loader: "ts" }).scan(source).exports;
    const exportedNames: string[] = [];
    for (const name of names) {
        const isExported = isNameExported(source, exportList, name);
        if (isExported)
            exportedNames.push(name);
    }
    return exportedNames;
}

function runGit(args: string[], cwd: string): string {
    const result = spawnSync("git", args, { cwd, encoding: "utf8" });
    if (result.error)
        throw result.error;
    return result.stdout;
}

function listScanRoots(repoRoot: string): string[] {
    const scanRoots = [repoRoot];
    const submoduleLines = runGit(["submodule", "foreach", "--quiet", "--recursive", "pwd"], repoRoot).split("\n");
    for (let i = 0; i < submoduleLines.length; i++) {
        const isEmpty = submoduleLines[i].length === 0;
        if (isEmpty)
            continue;
        scanRoots.push(submoduleLines[i]);
    }
    return scanRoots;
}

function listAbsolutePathsOfRoot(scanRoot: string): string[] {
    const absolutePaths: string[] = [];
    const lines = runGit(["ls-files", "--cached", "--others", "--exclude-standard", "*.ts", "*.html", "*.css"], scanRoot).split("\n");
    for (let i = 0; i < lines.length; i++) {
        const isEmpty = lines[i].length === 0;
        if (isEmpty)
            continue;
        const absolutePath = resolve(scanRoot, lines[i]);
        const existsOnDisk = existsSync(absolutePath);
        if (!existsOnDisk)
            continue;
        // git keeps the old name after a change of letter case only, so take that name from the disk.
        const diskPath = realpathSync.native(absolutePath);
        const isSameButCase = diskPath.toLowerCase() === absolutePath.toLowerCase();
        absolutePaths.push(isSameButCase ? diskPath : absolutePath);
    }
    return absolutePaths;
}

function listFilesToScan(repoRoot: string): string[] {
    const absolutePaths: string[] = [];
    const scanRoots = listScanRoots(repoRoot);
    for (let r = 0; r < scanRoots.length; r++)
        absolutePaths.push(...listAbsolutePathsOfRoot(scanRoots[r]));
    return filterUniqueDebtCheckedFiles(absolutePaths);
}

function buildDebtLine(filePath: string, printedLines: number[]): string {
    const sedAddresses: string[] = [];
    for (let j = 0; j < printedLines.length; j++)
        sedAddresses.push(`${printedLines[j]}p`);
    return `${filePath}: lines ${printedLines.join(",")}  show: nl -ba '${filePath}' | sed -n '${sedAddresses.join(";")}'`;
}

function addFileDebt(report: RepoDebtReport, filePath: string, debt: FileDebt, maxFileLines: number): void {
    const runs = applyReflowToFile(filePath);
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

function collectRepoDebt(files: string[], maxFileLines: number): RepoDebtReport {
    const report: RepoDebtReport = { overLimitFiles: [], debtLines: [], fileDebtCounts: {}, details: {}, exportedFunctionsToRename: [] };
    for (let i = 0; i < files.length; i++)
        applyReflowToFile(files[i]);
    const debts = computeDebtForFiles(files);
    for (let i = 0; i < files.length; i++) {
        const debt = debts[i];
        if (debt === undefined)
            continue;
        for (const functionName of listExportedNames(files[i], debt.misnamedFunctionNames!))
            report.exportedFunctionsToRename.push({ path: files[i], functionName });
        addFileDebt(report, files[i], debt, maxFileLines);
    }
    return report;
}

function writeDebtLog(repoRoot: string, ledger: ReturnType<typeof buildLedger>, report: RepoDebtReport): string {
    const logFolder = getValues(readSettings(DISPATCHER_DIR), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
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

async function main(): Promise<void> {
    const repoRoot = runGit(["rev-parse", "--show-toplevel"], process.cwd()).trim();
    const files = listFilesToScan(repoRoot);
    // File names come first: while one is bad, no other check runs and no file changes.
    const hasBadFileNames = await writeFileNameLayer(files, repoRoot);
    if (hasBadFileNames)
        process.exit(0);
    const maxFileLines = Number(getValues(readSettings(DISPATCHER_DIR), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES);
    const report = collectRepoDebt(files, maxFileLines);
    const ledger = buildLedger(report.fileDebtCounts);
    const logPath = writeDebtLog(repoRoot, ledger, report);
    printDebtReport(ledger.total, report, maxFileLines, logPath);
}

if (import.meta.main) {
    main();
}
