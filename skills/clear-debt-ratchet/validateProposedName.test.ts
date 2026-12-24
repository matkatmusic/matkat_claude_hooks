import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getFixtureFiles, createFixtureRepo } from "./applyFunctionNamePicksTestHelpers.ts";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { executeNameCheck, executeNameCheckRun, listNamesTheCheckRefuses,listNamesTheDebtRuleFlags } from "./validateProposedNameTestHelpers.ts";

test("test_an_allowed_name_prints_ok_and_changes_no_file", () => {
    const repo = createFixtureRepo();
    assert.equal(executeNameCheck(repo, ["a.ts", "getValue", "readValue", "1"]), "ok");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
    assert.equal(readRepoFile(repo, "b.ts"), getFixtureFiles()["b.ts"]);
});

test("test_an_underscore_after_the_verb_is_named_as_the_reason", () => {
    const repo = createFixtureRepo();
    assert.equal(executeNameCheck(repo, ["a.ts", "getValue", "get_user_name", "1"]), "get_user_name has an underscore after the verb");
    assert.equal(executeNameCheck(repo, ["a.ts", "getValue", "getUser_name", "1"]), "getUser_name has an underscore after the verb");
});

test("test_a_name_with_no_verb_and_an_allowed_names_name_are_refused", () => {
    const repo = createFixtureRepo();
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "getter_x", "1"]),/does not start with a verb/);
    // Off: the debt rule accepts an allowedNames.json name, so the program accepts it too.
    // assert.match(executeNameCheck(repo, ["a.ts", "getValue", "main"]), /does not start with a verb/);
});

test("test_the_check_gives_the_answer_of_the_debt_rule_for_typescript_names", () => {
    const names = ["tmux_createNewPane", "git_createCommit", "create_new_pane", "tmux_create_new_pane", "tmuxCreatePane", "main", "toString"];
    assert.deepEqual(listNamesTheCheckRefuses("a.ts", names), listNamesTheDebtRuleFlags("a.ts", names));
});

test("test_the_check_gives_the_answer_of_the_debt_rule_for_python_names", () => {
    const names = ["tmux_createNewPane", "git_createCommit", "create_new_pane", "tmux_create_new_pane", "tmuxCreatePane", "main", "visit_Name", "__enter__", "_getValue"];
    assert.deepEqual(listNamesTheCheckRefuses("a.py", names), listNamesTheDebtRuleFlags("a.py", names));
});

test("test_a_name_that_the_file_has_and_the_old_name_are_refused", () => {
    const repo = createFixtureRepo();
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "getOther", "1"]), /already has the name getOther/);
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "getValue", "1"]), /already has the name getValue/);
});

test("test_a_function_that_the_program_cannot_rename_is_refused", () => {
    const repo = createFixtureRepo();
    // assert.match(executeNameCheck(repo, ["a.ts", "getHidden", "readHidden", "7"]), /exports no function getHidden/);
    assert.match(executeNameCheck(repo, ["a.ts", "getMissing", "readMissing", "7"]), /exports no function getMissing/);
});

// test("test_a_name_for_a_rename_by_hand_is_checked_for_its_shape_only", () => {
//     const repo = createFixtureRepo();
//     assert.equal(executeNameCheck(repo, ["a.ts", "getHidden", "readHidden", "byHand"]), "ok");
//     assert.equal(executeNameCheck(repo, ["a.ts", "getHidden", "read_hidden", "byHand"]), "read_hidden has an underscore after the verb");
// });

test("test_a_name_check_with_no_line_prints_the_refusal", () => {
    const repo = createFixtureRepo();
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "readValue"]), /give the line/);
});

test("test_a_name_check_with_a_line_that_is_not_a_number_fails", () => {
    const repo = createFixtureRepo();
    const run = executeNameCheckRun(repo, ["a.ts", "getValue", "readValue", "byHand"]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
});

test("test_a_python_name_is_checked_and_no_file_changes", () => {
    const text = "def valueOf():\n    return 1\n\n\ndef getOther():\n    return 2\n";
    const repo = createRepo({ "a.py": text });
    assert.equal(executeNameCheck(repo, ["a.py", "valueOf", "getValue", "1"]), "ok");
    assert.match(executeNameCheck(repo, ["a.py", "valueOf", "getOther", "1"]), /already has the name getOther/);
    assert.equal(readRepoFile(repo, "a.py"), text);
});
