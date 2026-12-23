#!/usr/bin/env bun
// Old: Usage: bun findDebtLog.ts <repoFolder>. Runs the report, changes no file, prints the debt log path.
// Usage: bun findDebtLog.ts <repoFolder> [fix]. Runs the report and prints the debt log path. Only "fix" changes files.
import { readDebtPaths } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { executeDebtReport } from "./listDebt.ts";
import { listDebtItemLines } from "./listDebtItems.ts";
import { isEveryLineListed } from "./pool/attentionList.ts";
import { readDebtLogFile } from "./readDebtLogFile.ts";

// export function findDebtLogPath(repoFolder: string): string {
//     executeDebtReport(repoFolder);
// A log of file names holds no other debt. When no helper can fix a name, the other debt must still show.
function isLogOfStuckNamesOnly(repoFolder: string, logPath: string): boolean {
    const { log, maxFileLines } = readDebtLogFile(logPath);
    if (!log.isFileNameLayer)
        return false;
    return isEveryLineListed(repoFolder, listDebtItemLines(log, maxFileLines));
}

export function findDebtLogPath(repoFolder: string, isFixing = false): string {
    executeDebtReport(repoFolder, isFixing);
    const logPath = readDebtPaths(repoFolder).logPath;
    if (isLogOfStuckNamesOnly(repoFolder, logPath))
        executeDebtReport(repoFolder, isFixing, true);
    return logPath;
}

function main(): void {
    const repoFolder = process.argv[2];
    if (repoFolder === undefined)
        // throw new Error("Usage: bun findDebtLog.ts <repoFolder>");
        throw new Error("Usage: bun findDebtLog.ts <repoFolder> [fix]");
    // console.log(findDebtLogPath(repoFolder));
    console.log(findDebtLogPath(repoFolder, process.argv[3] === "fix"));
}

if (import.meta.main)
    main();
