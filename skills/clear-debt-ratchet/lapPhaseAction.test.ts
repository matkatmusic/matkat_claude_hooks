// The rules for the start of a lap and for its phases.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { LapActionName, LapPhase, selectLapAction, type LapFacts } from "./lapAction.ts";
import type { LapState } from "./lapState.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

function assertChoice(facts: Partial<LapFacts>, state: Partial<LapState>, action: LapActionName, isLapStart: boolean): void {
    // The rules give this action, and say whether a new lap starts.
    const choice = selectLapAction(buildLapFacts(facts), buildLapState(state));
    assert.equal(choice.action, action);
    assert.equal(choice.isLapStart, isLapStart);
}

function registerLapStartTests(): void {
    const renameWork = { hasRenames: true, hasValueJobs: true };
    const sameDebt = { lastLapDebtLines: ["a.ts:1: x"] };
    const otherDebt = { lastLapDebtLines: ["b.ts:1: x"] };
    test("test_lap_start_with_renames_gives_rename", assertChoice.bind(null, renameWork, {}, LapActionName.Rename, true));
    test("test_lap_start_with_value_jobs_and_no_renames_gives_values", assertChoice.bind(null, { hasValueJobs: true }, {}, LapActionName.Values, true));
    test("test_lap_start_with_other_debt_than_last_lap_gives_fix", assertChoice.bind(null, {}, otherDebt, LapActionName.Fix, true));
    test("test_same_debt_as_the_last_lap_gives_stop", assertChoice.bind(null, {}, sameDebt, LapActionName.Stop, false));
    test("test_same_debt_in_another_order_gives_stop", assertChoice.bind(null, { debtLines: ["b", "a"] }, { lastLapDebtLines: ["a", "b"] }, LapActionName.Stop, false));
    test("test_lap_11_gives_limit_before_the_same_debt_check", assertChoice.bind(null, {}, { ...sameDebt, phaseLapCounts: { rest: 10 } }, LapActionName.Limit, false));
    test("test_lap_10_still_starts", assertChoice.bind(null, {}, { ...otherDebt, phaseLapCounts: { rest: 9 } }, LapActionName.Fix, true));
}

function registerPhaseTests(): void {
    const renameWork = { hasRenames: true, hasValueJobs: true };
    const sameDebt = { lastLapDebtLines: ["a.ts:1: x"] };
    // Out of use, user decision: a lap works on the first debt phase, so names come before values and fix.
    // test("test_values_phase_with_value_jobs_gives_values", assertChoice.bind(null, renameWork, { ...sameDebt, nextPhase: LapPhase.Values }, LapActionName.Values, false));
    // test("test_values_phase_without_value_jobs_gives_fix_and_not_rename_again", assertChoice.bind(null, { hasRenames: true }, { ...sameDebt, nextPhase: LapPhase.Values }, LapActionName.Fix, false));
    test("test_fix_phase_gives_fix", assertChoice.bind(null, { hasValueJobs: true }, { ...sameDebt, nextPhase: LapPhase.Fix }, LapActionName.Fix, false));
    test("test_renames_come_before_the_fix_of_the_rest_phase", assertChoice.bind(null, renameWork, { ...sameDebt, nextPhase: LapPhase.Fix }, LapActionName.Rename, true));
    test("test_lap_limit_does_not_cut_a_lap_that_runs", assertChoice.bind(null, {}, { phaseLapCounts: { rest: 10 }, nextPhase: LapPhase.Fix }, LapActionName.Fix, false));
}

function main(): void {
    registerLapStartTests();
    registerPhaseTests();
}

if (import.meta.main) {
    main();
}
