import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo } from "../skills/prune-tests/tempRepoTestHelpers.ts";
import { executeReadOnlyReport } from "./debtRatchetSameNameTestHelpers.ts";
import { DefinitionLanguage, listDefinitionsOfName } from "./debtSameFunctionName.ts";
import { buildSameNameEntry,buildFunctionText, listEntriesOfRepoWithInnerRepo, listSameNameEntries } from "./debtSameFunctionNameTestHelpers.ts";

test("test_listDefinitionsOfName_gives_the_places_of_one_language_and_leaves_out_overrides", () => {
    const text = "export class Base {\n    getValue() { return 1; }\n}\nexport class Child extends Base {\n    getValue() { return 2; }\n}\n";
    const repoRoot = createRepo({ "a.ts": text, "b.py": "def getValue():\n    return 1\n" });
    assert.deepEqual(listDefinitionsOfName(repoRoot, "getValue", DefinitionLanguage.TypeScript), [{ file: `${repoRoot}/a.ts`, line: 2 }]);
    assert.deepEqual(listDefinitionsOfName(repoRoot, "getValue", DefinitionLanguage.Python), [{ file: `${repoRoot}/b.py`, line: 1 }]);
});

test("test_the_full_report_lists_two_functions_with_one_name", () => {
    const repo = createRepo({ "nameOne.ts": buildFunctionText("getValue"), "nameTwo.ts": buildFunctionText("getValue") });
    const output = executeReadOnlyReport(repo);
    assert.ok(output.includes("nameOne.ts: lines 1"), output);
    assert.ok(output.includes("nameTwo.ts: lines 1"), output);
});

test("test_listDefinitionsOfName_gives_nothing_for_main", () => {
    const repoRoot = createRepo({ "a.ts": "function main() {}\n" });
    assert.deepEqual(listDefinitionsOfName(repoRoot, "main", DefinitionLanguage.TypeScript), []);
});

test("test_two_typescript_files_with_one_name_get_one_line_each", () => {
    const entries = listSameNameEntries({ "a.ts": buildFunctionText("getValue"), "b.ts": buildFunctionText("getValue") });
    assert.deepEqual(entries, [buildSameNameEntry("a.ts:1", "getValue", "b.ts:1"), buildSameNameEntry("b.ts:1", "getValue", "a.ts:1")]);
});

test("test_three_functions_name_the_first_other_one_and_count_the_rest", () => {
    const text = buildFunctionText("getValue");
    const entries = listSameNameEntries({ "a.ts": text, "b.ts": text, "c.ts": text });
    assert.equal(entries[0], buildSameNameEntry("a.ts:1", "getValue", "b.ts:1 and 1 more"));
});

test("test_a_nested_function_a_method_and_an_arrow_share_a_name", () => {
    const text = "export function outer() {\n    function getValue() { return 1; }\n    return getValue();\n}\nexport class Box {\n    getValue() { return 2; }\n}\nexport const holder = () => {\n    const getValue = () => 3;\n    return getValue();\n};\n";
    assert.equal(listSameNameEntries({ "a.ts": text }).length, 3);
});

test("test_main_overloads_declarations_and_comments_get_no_line", () => {
    const first = "function main() {}\nexport function getValue(value: string): void;\nexport function getValue(value: number): void;\nexport function getValue(value: unknown): void {}\n// function getOther() {}\nexport function getOther() {}\n";
    const second = "function main() {}\n// function getValue() {}\n";
    const declarations = "export declare function getValue(): void;\n";
    assert.deepEqual(listSameNameEntries({ "a.ts": first, "b.ts": second, "c.d.ts": declarations }), []);
});

test("test_a_typescript_name_and_a_python_name_are_apart", () => {
    assert.deepEqual(listSameNameEntries({ "a.ts": buildFunctionText("getValue"), "b.py": "def getValue():\n    return 1\n" }), []);
});

test("test_a_method_that_a_base_class_or_interface_declares_gets_no_line", () => {
    const base = "export class Base {\n    getValue() { return 1; }\n}\nexport interface Named {\n    getName(): string;\n}\n";
    const child = "import { Base, type Named } from \"./base.ts\";\nexport class Child extends Base implements Named {\n    getValue() { return 2; }\n    getName() { return \"child\"; }\n}\nexport class Other implements Named {\n    getName() { return \"other\"; }\n}\n";
    assert.deepEqual(listSameNameEntries({ "base.ts": base, "child.ts": child }), []);
});

test("test_a_method_that_a_subclass_adds_is_compared", () => {
    const text = "export class Base {}\nexport class Child extends Base {\n    getValue() { return 2; }\n}\nexport function getValue() { return 1; }\n";
    assert.equal(listSameNameEntries({ "a.ts": text }).length, 2);
});

test("test_an_object_function_that_a_type_declares_gets_no_line", () => {
    const text = "interface Host {\n    getName: () => string;\n}\nexport const first: Host = { getName: () => \"a\" };\nexport const second: Host = { getName() { return \"b\"; } };\n";
    assert.deepEqual(listSameNameEntries({ "a.ts": text }), []);
});

test("test_two_python_functions_with_one_name_get_one_line_each", () => {
    const entries = listSameNameEntries({ "a.py": "def get_value():\n    return 1\n", "b.py": "class Box:\n    def get_value(self):\n        return 2\n" });
    assert.deepEqual(entries, [buildSameNameEntry("a.py:1", "get_value", "b.py:2"), buildSameNameEntry("b.py:2", "get_value", "a.py:1")]);
});

test("test_python_main_dunder_setter_and_override_get_no_line", () => {
    const first = "def main():\n    pass\n\n\nclass Base:\n    def __init__(self):\n        pass\n\n    def get_value(self):\n        return 1\n\n    @property\n    def size(self):\n        return 1\n\n    @size.setter\n    def size(self, value):\n        pass\n";
    const second = "from a import Base\n\n\ndef main():\n    pass\n\n\nclass Child(Base):\n    def __init__(self):\n        pass\n\n    def get_value(self):\n        return 2\n";
    assert.deepEqual(listSameNameEntries({ "a.py": first, "b.py": second }), []);
});

test("test_each_method_of_a_class_with_a_python_base_outside_the_repo_gets_no_line", () => {
    const text = "from unittest import TestCase\n\n\nclass Check(TestCase):\n    def get_value(self):\n        return 1\n\n\ndef get_value():\n    return 2\n";
    assert.deepEqual(listSameNameEntries({ "a.py": text }), []);
});

test("test_seven_nested_fake_run_in_one_python_file_get_seven_lines", () => {
    let text = "";
    for (let i = 0; i < 7; i++)
        text += `def test_case${i}():\n    def fake_run():\n        return ${i}\n    assert fake_run() == ${i}\n\n\n`;
    assert.equal(listSameNameEntries({ "test_a.py": text }).length, 7);
});

test("test_a_file_of_an_inner_repo_is_not_compared_with_the_outer_repo", () => {
    const files = { "a.ts": buildFunctionText("getValue") };
    assert.deepEqual(listEntriesOfRepoWithInnerRepo(files, "inner/b.ts", buildFunctionText("getValue")), []);
});
