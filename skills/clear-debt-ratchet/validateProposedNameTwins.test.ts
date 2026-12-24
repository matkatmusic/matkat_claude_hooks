import { test } from "node:test";
import { strict as assert } from "node:assert";
import { applyFunctionNamePicks } from "./applyFunctionNamePicks.ts";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { executeNameCheck, getOtherFunctionSource } from "./validateProposedNameTestHelpers.ts";

test("test_a_name_that_another_typescript_file_has_is_refused_with_its_place", () => {
    const repo = createRepo({ "a.ts": "export function valueOf(): number {\n    return 1;\n}\n", "b.ts": getOtherFunctionSource() });
    assert.match(executeNameCheck(repo, ["a.ts", "valueOf", "readValue", "1"]), /another function has the name readValue: b\.ts:1/);
});

test("test_a_name_that_another_python_file_has_is_refused_with_its_place", () => {
    const repo = createRepo({ "a.py": "def valueOf():\n    return 1\n", "b.py": "def readValue():\n    return 2\n" });
    assert.match(executeNameCheck(repo, ["a.py", "valueOf", "readValue", "1"]), /another function has the name readValue: b\.py:1/);
});

test("test_a_name_that_only_the_other_language_has_is_allowed", () => {
    const repo = createRepo({ "a.py": "def valueOf():\n    return 1\n", "b.ts": getOtherFunctionSource() });
    assert.equal(executeNameCheck(repo, ["a.py", "valueOf", "readValue", "1"]), "ok");
});

test("test_the_name_main_is_allowed_beside_another_main", () => {
    const repo = createRepo({ "a.py": "def valueOf():\n    return 1\n", "b.py": "def main():\n    return 2\n" });
    assert.equal(executeNameCheck(repo, ["a.py", "valueOf", "main", "1"]), "ok");
});

test("test_the_second_of_two_picks_with_the_same_new_name_is_refused", () => {
    const repo = createRepo({ "a.ts": "export function valueOf(): number {\n    return 1;\n}\n", "b.ts": "export function textOf(): number {\n    return 2;\n}\n" });
    const picks = [{ path: "a.ts", oldName: "valueOf", newName: "readValue", line: 1 }, { path: "b.ts", oldName: "textOf", newName: "readValue", line: 1 }];
    const result = applyFunctionNamePicks(repo, picks);
    assert.equal(result.refused.length, 1);
    assert.match(result.refused[0].refusal, /another function has the name readValue: a\.ts:1/);
    assert.match(readRepoFile(repo, "b.ts"), /function textOf/);
});
