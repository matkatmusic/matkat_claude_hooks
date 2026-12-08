#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { LapKind } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";

function assertMissingStateFileGivesEmptyLaps(): void {
    // Make a project folder that has no state file.
    const projectTop = mkdtempSync(`${tmpdir()}/lap-state-`);
    // Reading the state gives empty lists.
    assert.deepEqual(readLapState(projectTop), { laps: [], loadableFiles: [] });
}

function assertStateWrittenThenReadIsTheSame(): void {
    // Make a project folder and a state with one lap.
    const projectTop = mkdtempSync(`${tmpdir()}/lap-state-`);
    const state = { laps: [{ kind: LapKind.Fix, total: 3, splitFiles: [] }], loadableFiles: ["/x/a.ts"] };
    // Write the state, with no workflow folder in place yet.
    writeLapState(projectTop, state);
    // Reading gives the same state.
    assert.deepEqual(readLapState(projectTop), state);
}

function main(): void {
    test("test_missing_state_file_gives_empty_laps", assertMissingStateFileGivesEmptyLaps);
    test("test_state_written_then_read_is_the_same", assertStateWrittenThenReadIsTheSame);
}

if (import.meta.main) {
    main();
}
