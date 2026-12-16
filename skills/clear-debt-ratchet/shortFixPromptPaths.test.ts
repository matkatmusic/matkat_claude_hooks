// The check command of a fix prompt names each file that the helper gets to check.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo } from "./buildFixPromptTestHelpers.ts";
import { DebtKind } from "./debtKinds.ts";
import { getStopRuleLines } from "./formatCheckSection.ts";
import { getDebtCheckCommand } from "./formatDebtCheck.ts";
import { executeCommand } from "./formatDebtCheckTestHelpers.ts";
import { collectRestFacts, createRepeatedDetail } from "./shortFixPromptTestHelpers.ts";

test("test_a_ts_source_with_no_test_file_gets_only_its_path_in_the_command", () => {
    const repo = createRepo({ "a.ts": "x\n" });
    const facts = collectRestFacts(repo, "a.ts", createRepeatedDetail(1));
    assert.ok(facts.checkCommand.endsWith(`checkDebt.ts" "${repo}/a.ts"`));
});

test("test_the_command_of_a_py_test_file_names_its_helper_file_too", () => {
    const repo = createRepo({ "test_a.py": "x\nx\n", "aTestHelpers.py": "# test-helpers\n" });
    // const facts = collectTestFormFacts(`${repo}/test_a.py`, repo, createMixedDetail("test_a.py"));
    const facts = collectRestFacts(repo, "test_a.py", createRepeatedDetail(1));
    assert.ok(facts.checkCommand.endsWith(`"${repo}/test_a.py" "${repo}/aTestHelpers.py"`));
});

test("test_the_command_of_a_ts_source_names_its_helper_file_too", () => {
    const repo = createRepo({ "a.ts": "x\n", "a.test.ts": "x\n", "aTestHelpers.ts": "// test-helpers\n" });
    const facts = collectRestFacts(repo, "a.ts", createRepeatedDetail(1));
    assert.ok(facts.checkCommand.endsWith(`"${repo}/a.ts" "${repo}/a.test.ts" "${repo}/aTestHelpers.ts"`));
});

test("test_the_command_of_a_ts_test_file_names_its_helper_file_too", () => {
    const repo = createRepo({ "a.test.ts": "x\nx\n", "aTestHelpers.ts": "// test-helpers\n" });
    // const facts = collectTestFormFacts(`${repo}/a.test.ts`, repo, createMixedDetail("a.test.ts"));
    const facts = collectRestFacts(repo, "a.test.ts", createRepeatedDetail(1));
    assert.ok(facts.checkCommand.endsWith(`"${repo}/a.test.ts" "${repo}/aTestHelpers.ts"`));
});

test("test_the_command_of_a_css_file_names_only_that_file", () => {
    const repo = createRepo({ "a.css": "x\n" });
    const facts = collectRestFacts(repo, "a.css", createRepeatedDetail(1));
    assert.ok(facts.checkCommand.endsWith(`checkDebt.ts" "${repo}/a.css"`));
});

test("test_the_command_of_the_stop_rule_runs_and_prints_more_than_one_batch", { timeout: 20000 }, () => {
    // 40 form faults are more than the limit of one run
    const repo = createRepo({ "a.test.ts": "const a = 1;\n".repeat(40) });
    const command = getDebtCheckCommand([`${repo}/a.test.ts`], DebtKind.TestForm);
    const stopRule = getStopRuleLines(command).join("\n");
    const allCommand = stopRule.match(/^ {4}(.* --all)$/m)![1];
    const limitedRun = executeCommand(command);
    const fullRun = executeCommand(allCommand);
    assert.equal(fullRun.status, 1);
    assert.ok(fullRun.stdout.split("\n").length > limitedRun.stdout.split("\n").length);
});

test("test_the_command_quotes_a_submodule_path_with_a_space", () => {
    const repo = createRepo({ "sub module/b.py": "x\n" });
    const facts = collectRestFacts(repo, "sub module/b.py", createRepeatedDetail(1));
    assert.ok(facts.checkCommand.endsWith(`checkDebt.ts" "${repo}/sub module/b.py"`));
});
