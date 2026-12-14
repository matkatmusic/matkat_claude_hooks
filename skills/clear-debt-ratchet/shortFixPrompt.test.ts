// A fix prompt is short for every file kind, and a tests phase prompt holds only test file form work.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createDetail, createRepo } from "./buildFixPromptTestHelpers.ts";
import { getNewTestFirstLines, getReadAgainLine, getStopRuleLines } from "./formatCheckSection.ts";
import { getDebtCheckCommand } from "./formatDebtCheck.ts";
import { getKeptNamesRuleLine } from "./formatFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";
// import { assertPromptSizeIsSteady, assertPromptHoldsLoop, collectRestFacts, createMixedFormRepo, createRepeatedDetail, getOtherMessage, getVerbMessage, readFirstPrompt } from "./shortFixPromptTestHelpers.ts";
import { assertPromptSizeIsSteady, assertPromptHoldsLoop, collectRestFacts, createRepeatedDetail, getVerbMessage } from "./shortFixPromptTestHelpers.ts";
// import { launchLap } from "./startLapLaunch.ts";
// import { createSettings } from "./startLapLaunchTestHelper.ts";

// testFormFacts.ts is turned off. startFixLap.test.ts checks the sections of a testForm prompt.
// test("test_a_tests_phase_prompt_of_a_py_test_file_holds_only_the_form_command", () => {
//     const repo = createRepo({ "test_a.py": "x\nx\n" });
//     const facts = collectTestFormFacts(`${repo}/test_a.py`, repo, createMixedDetail("test_a.py"));
//     const prompt = formatFixPrompt(facts);
//     assert.ok(facts.checkCommand.includes(`checkDebt.ts" --test-form-only "${repo}/test_a.py"`));
//     assertPromptHoldsLoop(prompt, facts.checkCommand);
//     assert.deepEqual(listSectionTitles(prompt), ["## Debt check", "## Tests"]);
//     assert.ok(prompt.includes(`${repo}/aTestHelpers.py`));
// });
//
// test("test_a_tests_phase_prompt_of_a_ts_test_file_holds_only_the_form_command", () => {
//     const repo = createRepo({ "a.test.ts": "x\nx\n" });
//     const facts = collectTestFormFacts(`${repo}/a.test.ts`, repo, createMixedDetail("a.test.ts"));
//     const prompt = formatFixPrompt(facts);
//     assert.ok(facts.checkCommand.includes(`checkDebt.ts" --test-form-only "${repo}/a.test.ts"`));
//     assertPromptHoldsLoop(prompt, facts.checkCommand);
//     assert.equal(prompt.includes(getOtherMessage()), false);
//     assert.deepEqual(listSectionTitles(prompt), ["## Debt check", "## Tests"]);
//     assert.ok(prompt.includes(`${repo}/aTestHelpers.ts`));
// });

// launchLap is turned off. startFixLap.test.ts checks the prompt of a testForm fix.
// test("test_a_tests_phase_lap_writes_a_prompt_with_only_the_form_work", () => {
//     const { repo, log } = createMixedFormRepo();
//     launchLap(createSettings(repo), log, [], []);
//     const prompt = readFirstPrompt(repo);
//     assert.ok(prompt.includes("--kind testForm"));
//     assert.equal(prompt.includes(getOtherMessage()), false);
// });

test("test_a_rest_phase_prompt_of_each_file_kind_gives_the_full_command_and_no_lists", () => {
    for (const path of ["a.py", "a.ts", "a.css", "a.html"]) {
        const repo = createRepo({ [path]: "x\n" });
        const detail = createDetail({ eslintMessages: [{ line: 1, column: 1, message: "rule-message" }], longCommentLines: [1] });
        const facts = collectRestFacts(repo, path, detail);
        const prompt = formatFixPrompt(facts);
        assert.equal(facts.checkCommand.includes("--kind"), false);
        assertPromptHoldsLoop(prompt, facts.checkCommand);
        assert.equal(prompt.includes("rule-message"), false);
        assert.equal(prompt.includes("## Long comment lines"), false);
    }
});

test("test_a_job_with_a_new_test_file_writes_it_before_the_first_run", () => {
    for (const path of ["a.py", "a.ts"]) {
        const repo = createRepo({ [path]: "x\n" });
        const facts = collectRestFacts(repo, path, createDetail({ missingTest: true }));
        const prompt = formatFixPrompt(facts);
        const firstRunLines = getNewTestFirstLines(facts);
        assert.equal(firstRunLines.length, 1);
        assert.ok(prompt.includes(firstRunLines[0]));
        assert.ok(prompt.indexOf(firstRunLines[0]) < prompt.indexOf(facts.checkCommand));
    }
});

test("test_a_job_with_no_new_test_file_has_no_write_first_line", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const facts = collectRestFacts(repo, "a.ts", createDetail({}));
    assert.deepEqual(getNewTestFirstLines(facts), []);
});

test("test_a_py_prompt_does_not_grow_with_the_number_of_messages", () => {
    assertPromptSizeIsSteady("a.py");
});

test("test_a_ts_prompt_does_not_grow_with_the_number_of_messages", () => {
    assertPromptSizeIsSteady("a.ts");
});

test("test_a_py_prompt_holds_the_stop_rule", () => {
    const repo = createRepo({ "a.py": "x\n" });
    const prompt = formatFixPrompt(collectRestFacts(repo, "a.py", createRepeatedDetail(1)));
    assert.ok(prompt.includes(getStopRuleLines(getDebtCheckCommand([`${repo}/a.py`])).join("\n")));
});

test("test_the_stop_rule_runs_a_command_once_with_all_messages", () => {
    const fakeCommand = `bun "x/checkDebt.ts" --kind testForm "a.test.ts"`;
    const stopRule = getStopRuleLines(fakeCommand).join("\n");
    assert.ok(stopRule.includes(`${fakeCommand} --all`));
});

test("test_a_ts_file_keeps_the_exported_names_that_have_no_flag", () => {
    const repo = createRepo({ "a.ts": "function thing() {}\n" });
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 10, message: getVerbMessage() }] });
    const facts = collectRestFacts(repo, "a.ts", detail, ["keptExport"]);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes(getKeptNamesRuleLine()));
    assert.equal(prompt.includes("keptExport"), false);
});

test("test_a_py_file_with_a_flagged_export_keeps_the_list_of_flagged_names", () => {
    const repo = createRepo({ "a.py": "def thing():\n" });
    const detail = createDetail({ eslintMessages: [{ line: 1, column: 5, message: getVerbMessage() }] });
    const facts = collectRestFacts(repo, "a.py", detail, ["thing", "keptExport"]);
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes(": thing\n"));
    assert.equal(prompt.includes("keptExport"), false);
});

test("test_every_prompt_says_to_read_a_file_again_after_a_run", () => {
    for (const path of ["a.py", "a.ts", "a.css"]) {
        const repo = createRepo({ [path]: "x\n" });
        const prompt = formatFixPrompt(collectRestFacts(repo, path, createRepeatedDetail(1)));
        assert.ok(prompt.includes(getReadAgainLine()));
    }
});
