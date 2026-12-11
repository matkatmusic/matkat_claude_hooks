// A lap works on the first phase of the order that has debt: tests, split, names, rest.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DebtPhase, listTestFileMessages, listTestFormFiles, parsePhaseWord } from "./debtPhases.ts";
import { LapActionName, LapPhase, selectLapAction, type LapFacts } from "./lapAction.ts";
import type { LapState } from "./lapState.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";

function assertChoice(facts: Partial<LapFacts>, state: Partial<LapState>, action: LapActionName, phase: DebtPhase | undefined): void {
    const choice = selectLapAction(buildLapFacts(facts), buildLapState(state));
    assert.deepEqual([choice.action, choice.phase], [action, phase]);
}

function assertPhaseCommand(facts: Partial<LapFacts>, onlyPhase: DebtPhase, action: LapActionName, reason: string): void {
    const choice = selectLapAction(buildLapFacts(facts), buildLapState({}), onlyPhase);
    assert.deepEqual([choice.action, choice.reason], [action, reason]);
}

function assertNoProgressStopsWithThePhaseAndItsFiles(): void {
    const lines = ["/r/a.test.ts:3: form"];
    const choice = selectLapAction(buildLapFacts({ testFormLines: lines }), buildLapState({ lastLapDebtLines: lines }));
    assert.deepEqual([choice.action, choice.reason], [LapActionName.Stop, "the tests phase made no progress: /r/a.test.ts"]);
}

// A rename that failed leaves its name: the next names lap has the same debt.
function assertAFailedRenameStopsTheLoop(): void {
    const renameLines = ["/r/a.ts: value"];
    const choice = selectLapAction(buildLapFacts({ hasRenames: true, renameLines }), buildLapState({ lastLapDebtLines: renameLines }));
    assert.deepEqual([choice.action, choice.reason], [LapActionName.Stop, "the names phase made no progress: /r/a.ts"]);
}

function assertOnlyFormMessagesMakeATestFormFile(): void {
    const buildDetail = (message: string) => ({ eslintLines: [1], eslintMessages: [{ line: 1, column: 1, message }], longCommentLines: [], lineCount: 1, missingTest: false });
    const [formMessage, bodyMessage] = listTestFileMessages();
    const details = { "/r/a.test.ts": buildDetail(formMessage), "/r/b.test.ts": buildDetail("other"), "/r/c.test.ts": buildDetail(bodyMessage) };
    assert.deepEqual(listTestFormFiles({ files: {}, total: 2, details }), ["/r/a.test.ts", "/r/c.test.ts"]);
}

function assertAnUnknownPhaseWordThrows(): void {
    assert.throws(() => parsePhaseWord("test"), /Unknown phase word: test\. Use tests, split, names or rest/);
    assert.equal(parsePhaseWord("rest"), DebtPhase.Rest);
}

function registerOrderTests(): void {
    const form = { testFormLines: ["/r/a.test.ts:1: form"] };
    const tried = { splitFiles: ["a.ts", "page.html"], hasRestWork: true };
    test("test_debt_in_tests_and_rest_runs_tests_first", assertChoice.bind(null, form, {}, LapActionName.Fix, DebtPhase.TestForm));
    test("test_no_test_form_debt_and_a_long_file_gives_split", assertChoice.bind(null, { splitFiles: ["a.ts"], hasRenames: true }, {}, LapActionName.Split, DebtPhase.Split));
    test("test_given_up_long_files_do_not_block_the_names_phase", assertChoice.bind(null, { ...tried, hasRenames: true }, { triedSplitFiles: ["a.ts"] }, LapActionName.Rename, DebtPhase.Names));
    test("test_given_up_long_files_do_not_block_the_rest_phase", assertChoice.bind(null, tried, { triedSplitFiles: ["a.ts"] }, LapActionName.Fix, DebtPhase.Rest));
    test("test_a_file_that_a_fix_made_too_long_gives_split", assertChoice.bind(null, { splitFiles: ["b.ts"] }, { nextPhase: LapPhase.Fix }, LapActionName.Split, DebtPhase.Split));
    test("test_only_given_up_files_end_the_loop", assertChoice.bind(null, { splitFiles: ["page.html"], hasRestWork: false }, {}, LapActionName.Done, undefined));
    test("test_all_phases_at_zero_end_the_loop", assertChoice.bind(null, { total: 0 }, {}, LapActionName.Done, undefined));
}

function registerCommandTests(): void {
    const form = { testFormLines: ["/r/a.test.ts:1: form"] };
    test("test_a_phase_command_names_the_earlier_phase", assertPhaseCommand.bind(null, form, DebtPhase.Rest, LapActionName.Stop, "run /clear-debt-ratchet tests first to clear 1 lines of test file form debt"));
    test("test_a_phase_command_names_the_long_files", assertPhaseCommand.bind(null, { splitFiles: ["a.ts"] }, DebtPhase.Names, LapActionName.Stop, "run /clear-debt-ratchet split first to clear 1 files that are too long"));
    test("test_a_phase_command_names_the_bad_names", assertPhaseCommand.bind(null, { hasRenames: true, renameLines: ["a.ts: x"] }, DebtPhase.Rest, LapActionName.Stop, "run /clear-debt-ratchet names first to clear 1 bad names of exported functions"));
    test("test_a_phase_command_with_no_debt_in_its_phase_is_done", assertPhaseCommand.bind(null, {}, DebtPhase.Names, LapActionName.Done, "the names phase has no debt"));
}

function main(): void {
    registerOrderTests();
    registerCommandTests();
    test("test_a_phase_with_no_progress_stops_with_its_name_and_files", assertNoProgressStopsWithThePhaseAndItsFiles);
    test("test_a_failed_rename_stops_the_loop", assertAFailedRenameStopsTheLoop);
    test("test_only_the_form_message_makes_a_test_form_file", assertOnlyFormMessagesMakeATestFormFile);
    test("test_an_unknown_phase_word_throws", assertAnUnknownPhaseWordThrows);
}

if (import.meta.main) {
    main();
}
