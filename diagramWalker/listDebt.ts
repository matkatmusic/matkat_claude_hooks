// executeDebtReport runs the debt report. The debt lines come from listDebtItems.ts now.
import { spawnSync } from "node:child_process";
// import { readFileSync } from "node:fs";
// import { getDispatcherDirectory, getValues, readSettings } from "../shared/settings.ts";
// import { readDebtPaths, type DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";

// export function executeDebtReport(repoFolder: string): void {
export function executeDebtReport(repoFolder: string, isFixing = false, isSkippingFileNames = false, orderFlags: string[] = []): void {
    const reportPath = `${import.meta.dirname}/../debt-ratchet/debtRatchetReport.ts`;
    // --read-only: the report changes no file of the repo.
    const reportArguments = isFixing ? [reportPath] : [reportPath, "--read-only"];
    if (isSkippingFileNames)
        reportArguments.push("--skip-file-names");
    reportArguments.push(...orderFlags);
    // const run = spawnSync("bun", [reportPath, "--read-only"], { cwd: repoFolder, encoding: "utf8" });
    const run = spawnSync("bun", reportArguments,{ cwd: repoFolder, encoding: "utf8" });
    if (run.error)
        throw run.error;
    if (run.status !== 0)
        throw new Error(`The debt report ended with exit code ${run.status}:\n${run.stdout}${run.stderr}`);
}

// function listFileDebtLines(path: string, detail: DebtLog["details"][string]): string[] {
//     const lines: string[] = [];
//     for (const message of detail.eslintMessages ?? [])
//         lines.push(`${path}: ${message.message}`);
//     for (let index = 0; index < detail.longCommentLines.length; index++)
//         lines.push(`${path}: comment is too long`);
//     if (detail.missingTest)
//         lines.push(`${path}: missing test file`);
//     return lines;
// }

// // A log of file name items gives no long file line: a file is renamed before a split.
// function listLongFileLines(path: string, lineCount: number, maxFileLines: number, isFileNameLayer: boolean | undefined): string[] {
//     if (isFileNameLayer)
//         return [];
//     if (lineCount > maxFileLines)
//         return [`${path}: file is longer than ${maxFileLines} lines`];
//     return [];
// }

// export function listDebtLines(log: DebtLog, maxFileLines: number): string[] {
//     const lines: string[] = [];
//     for (const [path, count] of Object.entries(log.files)) {
//         const fileLines = count === 0 ? [] : listFileDebtLines(path, log.details[path]);
//         if (count > 0 && fileLines.length === 0)
//             throw new Error(`The debt log counts ${count} for ${path} and holds no line for it`);
//         lines.push(...fileLines);
//         lines.push(...listLongFileLines(path, log.details[path].lineCount, maxFileLines, log.isFileNameLayer));
//     }
//     return lines;
// }

// function main(): void {
//     const repoFolder = process.argv[2];
//     if (repoFolder === undefined)
//         throw new Error("Usage: bun listDebt.ts <repoFolder>");
//     executeDebtReport(repoFolder);
//     const log: DebtLog = JSON.parse(readFileSync(readDebtPaths(repoFolder).logPath, "utf8"));
//     const maxFileLines = Number(getValues(readSettings(getDispatcherDirectory()), "debtRatchet").CLAUDE_HOOKS_DEBT_RATCHET_MAX_FILE_LINES);
//     for (const line of listDebtLines(log, maxFileLines))
//         console.log(line);
// }

// if (import.meta.main)
//     main();
