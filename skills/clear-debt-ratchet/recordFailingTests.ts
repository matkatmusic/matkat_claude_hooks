#!/usr/bin/env bun
// Stores the failing tests, tells if they are the same as the last run, and batches them.
import { readLapState, writeLapState } from "./lapState.ts";
// import { listTestRepairBatches, type FailingTest } from "./listTestRepairBatches.ts";
import type { FailingTest } from "./listTestRepairBatches.ts";
import { listTestRepairGroups } from "./listTestRepairGroups.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";

export function storeFailingTests(repoRoot: string, testNames: string[]): { isSameAsLastRun: boolean; failingTests: string[] } {
    const failingTests = [...testNames].sort();
    const state = readLapState(repoRoot);
    // An undefined list gives undefined, so the first run is never the same.
    const isSameAsLastRun = JSON.stringify(state.lastFailingTests) === JSON.stringify(failingTests);
    writeLapState(repoRoot, { ...state, lastFailingTests: failingTests });
    return { isSameAsLastRun, failingTests };
}

// The batches come first: a bad path throws before the state file changes.
function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    const failingTests: FailingTest[] = JSON.parse(process.argv[2]);
    // const batches = listTestRepairBatches(failingTests);
    const groups = listTestRepairGroups(failingTests);
    const names: string[] = [];
    for (const failingTest of failingTests)
        names.push(failingTest.name);
    // console.log(JSON.stringify({ ...storeFailingTests(repoRoot, names), batches }));
    console.log(JSON.stringify({ ...storeFailingTests(repoRoot, names), groups }));
}

if (import.meta.main) {
    main();
}
