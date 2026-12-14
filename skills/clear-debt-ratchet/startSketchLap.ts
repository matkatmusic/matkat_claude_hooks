#!/usr/bin/env bun
// Scans the whole repo for one lap and prints the next box of the sketch as one JSON object.
import { spawnSync } from "node:child_process";
import { DebtKind } from "./debtKinds.ts";
import { readDebtOrder, readDebtPaths } from "./orderDebtFixes.ts";
import { buildRunDebt, type RunDebt } from "./runDebt.ts";
import { selectLoopBlock } from "./selectDebtBlock.ts";
import { removeEarlierTmuxFolders } from "./tmuxFolders.ts";

// The output is captured, so only the JSON object reaches stdout.
function scanRepo(): void {
    const programPath = `${import.meta.dirname}/../../debt-ratchet/debtRatchetReport.ts`;
    const run = spawnSync("bun", [programPath], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    const hasFailed = run.status !== 0;
    if (hasFailed)
        throw new Error(`${programPath} failed: ${run.error?.message ?? run.stderr}`);
}

function countDebt(debt: RunDebt): Record<string, number> {
    const debtCounts: Record<string, number> = {};
    for (const kind of Object.values(DebtKind))
        debtCounts[kind] = debt[kind].length;
    return debtCounts;
}

async function main(): Promise<void> {
    removeEarlierTmuxFolders(readDebtPaths(process.cwd()).repoRoot);
    scanRepo();
    const { log, splitFiles } = readDebtOrder();
    // A file name layer log holds only file names: its line counts make no debt.
    const longFiles = log.isFileNameLayer ? [] : splitFiles;
    const debt = buildRunDebt(log, longFiles, [], [], []);
    console.log(JSON.stringify({ block: selectLoopBlock(debt, []), debtCounts: countDebt(debt) }));
}

if (import.meta.main) {
    main();
}
