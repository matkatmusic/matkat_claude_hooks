#!/usr/bin/env bun
// Stores the result of a test run, names the next box of the sketch and groups the failing tests.
// import { readLapState, writeLapState } from "./lapState.ts";
import { readFileSync } from "node:fs";
// import { listFileHashes } from "./fileHashes.ts";
// import { listTestRepairBatches, type FailingTest } from "./listTestRepairBatches.ts";
import type { FailingTest } from "./listTestRepairBatches.ts";
import { listTestRepairGroups } from "./listTestRepairGroups.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { readRunState, resetDebtLoopLists, writeRunState, type RunState } from "./runState.ts";
import { createNamelessFailingTest, formatFailingKey, selectRerunBlock, selectSuiteBlock } from "./selectSuiteBlock.ts";
import { SketchBlock } from "./sketchBlock.ts";

export enum TestRunKind {
    Suite = "suite",
    Rerun = "rerun",
}

export interface TestRun { kind: TestRunKind; hasPassed: boolean; failingTests: FailingTest[]; note: string }

// export function storeFailingTests(repoRoot: string, testNames: string[]): { isSameAsLastRun: boolean; failingTests: string[] } {
//     const failingTests = [...testNames].sort();
//     const state = readLapState(repoRoot);
//     // An undefined list gives undefined, so the first run is never the same.
//     const isSameAsLastRun = JSON.stringify(state.lastFailingTests) === JSON.stringify(failingTests);
//     writeLapState(repoRoot, { ...state, lastFailingTests: failingTests });
//     return { isSameAsLastRun, failingTests };
// }

// A failed rerun with no test name still counts as a failing test.
function listStillFailing(run: TestRun): FailingTest[] {
    if (run.hasPassed)
        return run.failingTests;
    const isNameless = run.failingTests.length === 0;
    if (isNameless)
        return [createNamelessFailingTest()];
    return run.failingTests;
}

function selectBlockOfRun(run: TestRun, state: RunState): SketchBlock {
    const isRerun = run.kind === TestRunKind.Rerun;
    if (isRerun)
        return selectRerunBlock(listStillFailing(run), state.rerunFailKeys);
    // return selectSuiteBlock(run.hasPassed, formatFailingKey(run.failingTests), state.suiteFailKeys);
    return selectSuiteBlock(run.hasPassed, formatFailingKey(run.failingTests), state);
}

// A test with no file cannot go to a repair agent.
function listGroupsOfBlock(block: SketchBlock, failingTests: FailingTest[]): ReturnType<typeof listTestRepairGroups> {
    const isRepair = block === SketchBlock.B_FIX_CODE_OF_FAILING_TESTS;
    if (!isRepair)
        return [];
    for (const failingTest of failingTests) {
        const hasNoFile = failingTest.file === "";
        if (hasNoFile)
            return [];
    }
    return listTestRepairGroups(failingTests);
}

// The retry gives the stuck lines a new try, and the debt loop starts with empty lists.
function applyRetry(state: RunState): void {
    state.hasRetried = true;
    state.stuckLines = [];
    resetDebtLoopLists(state);
}

// function addSuiteRun(repoRoot: string, run: TestRun, state: RunState): void {
//     state.suiteFileHashes = listFileHashes(repoRoot);
//     if (!run.hasPassed)
//         state.suiteFailKeys.push(formatFailingKey(run.failingTests));
// }
// A failed suite run starts a new test phase: its failures are the first list of the phase.
function addSuiteRun(run: TestRun, block: SketchBlock, state: RunState): void {
    if (block === SketchBlock.B_RETRY_STUCK_ITEMS)
        applyRetry(state);
    if (run.hasPassed)
        return;
    const failKey = formatFailingKey(run.failingTests);
    state.suiteFailKeys.push(failKey);
    state.rerunFailKeys = [failKey];
}

// function addRerun(run: TestRun, state: RunState): void {
function addRerun(run: TestRun, block: SketchBlock, state: RunState): void {
    if (block === SketchBlock.B_FAILING_TESTS_PASS_AGAIN)
        resetDebtLoopLists(state);
    const stillFailing = listStillFailing(run);
    const hasFailingTests = stillFailing.length > 0;
    if (hasFailingTests)
        state.rerunFailKeys.push(formatFailingKey(stillFailing));
}

// The groups come first: a bad path throws before the state file changes.
export function storeTestRun(repoRoot: string, run: TestRun): { block: SketchBlock; groups: ReturnType<typeof listTestRepairGroups>; failingTests: FailingTest[] } {
    const state = readRunState(repoRoot);
    const block = selectBlockOfRun(run, state);
    const groups = listGroupsOfBlock(block, run.failingTests);
    const isSuite = run.kind === TestRunKind.Suite;
    if (isSuite)
        addSuiteRun(run, block, state);
    else
        addRerun(run, block, state);
    writeRunState(repoRoot, state);
    return { block, groups, failingTests: run.failingTests };
}

function validateTextField(value: Record<string, unknown>, field: string): void {
    const isText = typeof value[field] === "string";
    if (!isText)
        throw new Error(`The run file field ${field} is not text`);
}

function validateFailingTests(failingTests: unknown): void {
    const isList = Array.isArray(failingTests);
    if (!isList)
        throw new Error("The run file field failingTests is not a list");
    for (const failingTest of failingTests) {
        validateTextField(failingTest, "file");
        validateTextField(failingTest, "name");
    }
}

// A test agent writes the file, so each field is checked before the state file changes.
function validateTestRun(value: Record<string, unknown>): TestRun & { startError: string } {
    const isKnownKind = Object.values(TestRunKind).includes(value.kind as TestRunKind);
    if (!isKnownKind)
        throw new Error(`The run file field kind is not suite or rerun: ${value.kind}`);
    if (typeof value.hasPassed !== "boolean")
        throw new Error("The run file field hasPassed is not true or false");
    validateFailingTests(value.failingTests);
    validateTextField(value, "note");
    validateTextField(value, "startError");
    return value as unknown as TestRun & { startError: string };
}

// function main(): void {
//     const { repoRoot } = readDebtPaths(process.cwd());
//     console.log(JSON.stringify(storeTestRun(repoRoot, JSON.parse(process.argv[2]))));
// }
function main(): void {
    const { repoRoot } = readDebtPaths(process.cwd());
    const run = validateTestRun(JSON.parse(readFileSync(process.argv[2], "utf8")));
    const note = run.startError || run.note;
    console.log(JSON.stringify({ ...storeTestRun(repoRoot, { ...run, note }), note }));
}

if (import.meta.main) {
    main();
}
