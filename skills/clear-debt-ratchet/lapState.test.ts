#!/usr/bin/env bun
/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { LapPhase } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";

test("test_missing_state_file_gives_empty_laps", () => {
    // Make a project folder that has no state file.
    const projectTop = mkdtempSync(`${tmpdir()}/lap-state-`);
    // Reading the state gives the state before lap 1.
    const emptyState = { lapCount: 0, nextPhase: LapPhase.Rename, lastLapDebtLines: undefined, triedSplitFiles: [], reportedSplitFiles: [], lastFailingTests: undefined, loadableFiles: [], phaseLapCounts: {}, failedRenameFiles: [], reportedRenameFiles: [], putBackFiles: [] };
    assert.deepEqual(readLapState(projectTop), emptyState);
});

test("test_state_written_then_read_is_the_same", () => {
    // Make a project folder and a state in the middle of lap 1.
    const projectTop = mkdtempSync(`${tmpdir()}/lap-state-`);
    const state = { lapCount: 1, nextPhase: LapPhase.Fix, lastLapDebtLines: ["a"], triedSplitFiles: ["/x/b.ts"], reportedSplitFiles: [], lastFailingTests: ["t"], loadableFiles: ["/x/a.ts"], phaseLapCounts: {}, failedRenameFiles: [], reportedRenameFiles: [], putBackFiles: [] };
    // Write the state, with no workflow folder in place yet.
    writeLapState(projectTop, state);
    // Reading gives the same state.
    assert.deepEqual(readLapState(projectTop), state);
});
*/
