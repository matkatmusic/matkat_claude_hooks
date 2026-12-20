#!/usr/bin/env bun
// Usage: bun findDebtLog.ts <repoFolder>. Runs the report, changes no file, prints the debt log path.
import { readDebtPaths } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";
import { executeDebtReport } from "./listDebt.ts";

export function findDebtLogPath(repoFolder: string): string {
    executeDebtReport(repoFolder);
    return readDebtPaths(repoFolder).logPath;
}

function main(): void {
    const repoFolder = process.argv[2];
    if (repoFolder === undefined)
        throw new Error("Usage: bun findDebtLog.ts <repoFolder>");
    console.log(findDebtLogPath(repoFolder));
}

if (import.meta.main)
    main();
