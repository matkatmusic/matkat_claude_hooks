// test-helpers
import type { SpawnSyncReturns } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { executeBun, getRenamePath } from "./renameDebtTestHelper.ts";

// The real report does not list .py files yet, so the test writes the file name log.
export function executeRenameOfLog(repo: string, listedFiles: string[]): SpawnSyncReturns<string> {
    const files: Record<string, number> = {};
    for (const fileName of listedFiles)
        files[`${repo}/${fileName}`] = 1;
    const logPath = readDebtPaths(repo).logPath;
    writeFileSync(logPath, JSON.stringify({ files, total: listedFiles.length, details: {}, isFileNameLayer: true }));
    const run = executeBun(repo, getRenamePath());
    rmSync(logPath);
    return run;
}
