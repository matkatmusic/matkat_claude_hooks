import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getFixtureFiles, createFixtureRepo } from "./applyFunctionNamePicksTestHelpers.ts";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { executeNameCheck } from "./validateProposedNameTestHelpers.ts";

test("test_an_allowed_name_prints_ok_and_changes_no_file", () => {
    const repo = createFixtureRepo();
    assert.equal(executeNameCheck(repo, ["a.ts", "getValue", "readValue"]), "ok");
    assert.equal(readRepoFile(repo, "a.ts"), getFixtureFiles()["a.ts"]);
    assert.equal(readRepoFile(repo, "b.ts"), getFixtureFiles()["b.ts"]);
});

test("test_an_underscore_after_the_verb_is_named_as_the_reason", () => {
    const repo = createFixtureRepo();
    assert.equal(executeNameCheck(repo, ["a.ts", "getValue", "get_user_name"]), "get_user_name has an underscore after the verb");
    assert.equal(executeNameCheck(repo, ["a.ts", "getValue", "getUser_name"]), "getUser_name has an underscore after the verb");
});

test("test_a_name_with_no_verb_and_an_allowed_names_name_are_refused", () => {
    const repo = createFixtureRepo();
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "getter_x"]), /does not start with a verb/);
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "main"]), /does not start with a verb/);
});

test("test_a_name_that_the_file_has_and_the_old_name_are_refused", () => {
    const repo = createFixtureRepo();
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "getOther"]), /already has the name getOther/);
    assert.match(executeNameCheck(repo, ["a.ts", "getValue", "getValue"]), /already has the name getValue/);
});

test("test_a_function_that_the_program_cannot_rename_is_refused", () => {
    const repo = createFixtureRepo();
    assert.match(executeNameCheck(repo, ["a.ts", "getHidden", "readHidden"]), /exports no function getHidden/);
});

test("test_a_name_for_a_rename_by_hand_is_checked_for_its_shape_only", () => {
    const repo = createFixtureRepo();
    assert.equal(executeNameCheck(repo, ["a.ts", "getHidden", "readHidden", "byHand"]), "ok");
    assert.equal(executeNameCheck(repo, ["a.ts", "getHidden", "read_hidden", "byHand"]), "read_hidden has an underscore after the verb");
});

test("test_a_python_name_is_checked_and_no_file_changes", () => {
    const text = "def valueOf():\n    return 1\n\n\ndef getOther():\n    return 2\n";
    const repo = createRepo({ "a.py": text });
    assert.equal(executeNameCheck(repo, ["a.py", "valueOf", "getValue"]), "ok");
    assert.match(executeNameCheck(repo, ["a.py", "valueOf", "getOther"]), /already has the name getOther/);
    assert.equal(readRepoFile(repo, "a.py"), text);
});
