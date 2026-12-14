/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// A lap works on the first phase of the order that has debt: tests, split, names, rest.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { DebtPhase, listTestFileMessages, listTestFormFiles, parsePhaseWord } from "./debtPhases.ts";
import { LapActionName, LapPhase, selectLapAction } from "./lapAction.ts";
import { buildLapFacts, buildLapState } from "./lapTestHelper.ts";
import { assertChoice, assertPhaseCommand } from "./debtPhasesTestHelpers.ts";

test("test_debt_in_tests_and_rest_runs_tests_first", () => {
    assertChoice({ testFormLines: ["/r/a.test.ts:1: form"] }, {}, LapActionName.Fix, DebtPhase.TestForm);
});

test("test_no_test_form_debt_and_a_long_file_gives_split", () => {
    assertChoice({ splitFiles: ["a.ts"], hasRenames: true }, {}, LapActionName.Split, DebtPhase.Split);
});

test("test_given_up_long_files_do_not_block_the_names_phase", () => {
    const tried = { splitFiles: ["a.ts", "page.html"], hasRestWork: true };
    assertChoice({ ...tried, hasRenames: true }, { triedSplitFiles: ["a.ts"] }, LapActionName.Rename, DebtPhase.Names);
});

test("test_given_up_long_files_do_not_block_the_rest_phase", () => {
    const tried = { splitFiles: ["a.ts", "page.html"], hasRestWork: true };
    assertChoice(tried, { triedSplitFiles: ["a.ts"] }, LapActionName.Fix, DebtPhase.Rest);
});

test("test_a_file_that_a_fix_made_too_long_gives_split", () => {
    assertChoice({ splitFiles: ["b.ts"] }, { nextPhase: LapPhase.Fix }, LapActionName.Split, DebtPhase.Split);
});

test("test_only_given_up_files_end_the_loop", () => {
    assertChoice({ splitFiles: ["page.html"], hasRestWork: false }, {}, LapActionName.Done, undefined);
});

test("test_all_phases_at_zero_end_the_loop", () => {
    assertChoice({ total: 0 }, {}, LapActionName.Done, undefined);
});

test("test_a_phase_command_names_the_earlier_phase", () => {
    assertPhaseCommand({ testFormLines: ["/r/a.test.ts:1: form"] }, DebtPhase.Rest, LapActionName.Stop, "run /clear-debt-ratchet tests first to clear 1 lines of test file form debt");
});

test("test_a_phase_command_names_the_long_files", () => {
    assertPhaseCommand({ splitFiles: ["a.ts"] }, DebtPhase.Names, LapActionName.Stop, "run /clear-debt-ratchet split first to clear 1 files that are too long");
});

test("test_a_phase_command_names_the_bad_names", () => {
    assertPhaseCommand({ hasRenames: true, renameLines: ["a.ts: x"] }, DebtPhase.Rest, LapActionName.Stop, "run /clear-debt-ratchet names first to clear 1 bad names of exported functions");
});

test("test_a_phase_command_with_no_debt_in_its_phase_is_done", () => {
    assertPhaseCommand({}, DebtPhase.Names, LapActionName.Done, "the names phase has no debt");
});

test("test_a_phase_with_no_progress_stops_with_its_name_and_files", () => {
    const lines = ["/r/a.test.ts:3: form"];
    const choice = selectLapAction(buildLapFacts({ testFormLines: lines }), buildLapState({ lastLapDebtLines: lines }));
    assert.deepEqual([choice.action, choice.reason], [LapActionName.Stop, "the tests phase made no progress: /r/a.test.ts"]);
});

test("test_a_failed_rename_stops_the_loop", () => {
    // A rename that failed leaves its name: the next names lap has the same debt.
    const renameLines = ["/r/a.ts: value"];
    const choice = selectLapAction(buildLapFacts({ hasRenames: true, renameLines }), buildLapState({ lastLapDebtLines: renameLines }));
    assert.deepEqual([choice.action, choice.reason], [LapActionName.Stop, "the names phase made no progress: /r/a.ts"]);
});

test("test_only_the_form_message_makes_a_test_form_file", () => {
    const buildDetail = (message: string) => ({ eslintLines: [1], eslintMessages: [{ line: 1, column: 1, message }], longCommentLines: [], lineCount: 1, missingTest: false });
    const [formMessage, bodyMessage] = listTestFileMessages();
    const details = { "/r/a.test.ts": buildDetail(formMessage), "/r/b.test.ts": buildDetail("other"), "/r/c.test.ts": buildDetail(bodyMessage) };
    assert.deepEqual(listTestFormFiles({ files: {}, total: 2, details }), ["/r/a.test.ts", "/r/c.test.ts"]);
});

test("test_an_unknown_phase_word_throws", () => {
    function parseUnknownPhaseWord(): void {
        parsePhaseWord("test");
    }
    assert.throws(parseUnknownPhaseWord, /Unknown phase word: test\. Use tests, split, names or rest/);
    assert.equal(parsePhaseWord("rest"), DebtPhase.Rest);
});
*/
