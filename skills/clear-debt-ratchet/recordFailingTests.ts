#!/usr/bin/env bun
// Tells whether the failing tests are those of the last full suite run, and stores them.
import { readLapState, writeLapState } from "./lapState.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";

export function storeFailingTests(repoRoot: string, testNames: string[]): { isSameAsLastRun: boolean; failingTests: string[] } {
    const failingTests = [...testNames].sort();
    const state = readLapState(repoRoot);
    // An undefined list gives undefined, so the first run is never the same.
    const isSameAsLastRun = JSON.stringify(state.lastFailingTests) === JSON.stringify(failingTests);
    writeLapState(repoRoot, { ...state, lastFailingTests: failingTests });
    return { isSameAsLastRun, failingTests };
}

function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    console.log(JSON.stringify(storeFailingTests(repoRoot, process.argv.slice(2))));
}

if (import.meta.main) {
    main();
}
