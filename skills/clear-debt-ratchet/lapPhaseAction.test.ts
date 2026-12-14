/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// The rules for the start of a lap and for its phases.
import { test } from "node:test";
import { LapActionName, LapPhase } from "./lapAction.ts";
import { assertChoice } from "./lapPhaseActionTestHelpers.ts";

test("test_lap_start_with_renames_gives_rename", () => {
    assertChoice({ hasRenames: true, hasValueJobs: true }, {}, LapActionName.Rename, true);
});

test("test_lap_start_with_value_jobs_and_no_renames_gives_values", () => {
    assertChoice({ hasValueJobs: true }, {}, LapActionName.Values, true);
});

test("test_lap_start_with_other_debt_than_last_lap_gives_fix", () => {
    assertChoice({}, { lastLapDebtLines: ["b.ts:1: x"] }, LapActionName.Fix, true);
});

test("test_same_debt_as_the_last_lap_gives_stop", () => {
    assertChoice({}, { lastLapDebtLines: ["a.ts:1: x"] }, LapActionName.Stop, false);
});

test("test_same_debt_in_another_order_gives_stop", () => {
    assertChoice({ debtLines: ["b", "a"] }, { lastLapDebtLines: ["a", "b"] }, LapActionName.Stop, false);
});

test("test_lap_11_gives_limit_before_the_same_debt_check", () => {
    assertChoice({}, { lastLapDebtLines: ["a.ts:1: x"], phaseLapCounts: { rest: 10 } }, LapActionName.Limit, false);
});

test("test_lap_10_still_starts", () => {
    assertChoice({}, { lastLapDebtLines: ["b.ts:1: x"], phaseLapCounts: { rest: 9 } }, LapActionName.Fix, true);
});

// Out of use, user decision: a lap works on the first debt phase, so names come before values and fix.
// test("test_values_phase_with_value_jobs_gives_values", () => { assertChoice({ hasRenames: true, hasValueJobs: true }, { lastLapDebtLines: ["a.ts:1: x"], nextPhase: LapPhase.Values }, LapActionName.Values, false); });
// test("test_values_phase_without_value_jobs_gives_fix_and_not_rename_again", () => { assertChoice({ hasRenames: true }, { lastLapDebtLines: ["a.ts:1: x"], nextPhase: LapPhase.Values }, LapActionName.Fix, false); });

test("test_fix_phase_gives_fix", () => {
    assertChoice({ hasValueJobs: true }, { lastLapDebtLines: ["a.ts:1: x"], nextPhase: LapPhase.Fix }, LapActionName.Fix, false);
});

test("test_renames_come_before_the_fix_of_the_rest_phase", () => {
    assertChoice({ hasRenames: true, hasValueJobs: true }, { lastLapDebtLines: ["a.ts:1: x"], nextPhase: LapPhase.Fix }, LapActionName.Rename, true);
});

test("test_lap_limit_does_not_cut_a_lap_that_runs", () => {
    assertChoice({}, { phaseLapCounts: { rest: 10 }, nextPhase: LapPhase.Fix }, LapActionName.Fix, false);
});
*/
