import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRepoWithFiles } from "../debtCommandsTestHelpers.ts";
import { listNameFacts } from "./listNameFacts.ts";

function listFactsOfRepo(fileTexts: Record<string, string>, fileName: string): { facts: string; filePath: string } {
    const repo = createRepoWithFiles(fileTexts);
    const filePath = join(repo, fileName);
    return { facts: listNameFacts(repo, filePath).join("\n"), filePath };
}

test("test_listNameFacts_gives_the_name_and_5_lines_of_a_top_level_function", { timeout: 60000 }, () => {
    const text = "export function value_of(): number {\n    const a = 1;\n    const b = 2;\n    const c = 3;\n    const d = 4;\n    return a + b + c + d;\n}\n";
    const { facts, filePath } = listFactsOfRepo({ "a.ts": text }, "a.ts");
    assert.ok(facts.includes(`${filePath}:1 value_of\n`), facts);
    // The signature line and 4 lines after it, and no more.
    assert.ok(facts.includes("const d = 4;"), facts);
    assert.ok(!facts.includes("return a + b + c + d;"), facts);
});

test("test_listNameFacts_gives_3_callers_and_counts_the_others", { timeout: 60000 }, () => {
    const caller = 'import { value_of } from "./a.ts";\nvalue_of();\nvalue_of();\nvalue_of();\nvalue_of();\nconst value_of_other = 1;\n';
    const { facts } = listFactsOfRepo({ "a.ts": "export function value_of(): number {\n    return 1;\n}\n", "b.ts": caller }, "a.ts");
    assert.ok(facts.includes("b.ts:1 import { value_of }"), facts);
    assert.ok(facts.includes("b.ts:3 value_of();"), facts);
    // 5 places hold the whole word: 3 are shown. value_of_other is a different word.
    assert.ok(!facts.includes("b.ts:4 "), facts);
    assert.ok(facts.includes("and 2 more"), facts);
});

test("test_listNameFacts_marks_a_function_inside_another_function", { timeout: 60000 }, () => {
    const text = "export function getValue(): number {\n    function value_of(): number {\n        return 1;\n    }\n    return value_of();\n}\n";
    const { facts, filePath } = listFactsOfRepo({ "a.ts": text }, "a.ts");
    assert.ok(facts.includes(`${filePath}:2 value_of (inside another function: rename it by hand)`), facts);
});

test("test_listNameFacts_gives_no_mark_to_a_const_function_at_the_top_level", { timeout: 60000 }, () => {
    const { facts, filePath } = listFactsOfRepo({ "a.ts": "export const value_of = () => 1;\n" }, "a.ts");
    assert.ok(facts.includes(`${filePath}:1 value_of\n`), facts);
});

test("test_listNameFacts_names_each_function_of_the_file", { timeout: 60000 }, () => {
    const text = "export function value_of(): number {\n    return 1;\n}\n\nexport function size_of(): number {\n    return 2;\n}\n";
    const { facts, filePath } = listFactsOfRepo({ "a.ts": text }, "a.ts");
    assert.ok(facts.includes(`${filePath}:1 value_of`), facts);
    assert.ok(facts.includes(`${filePath}:5 size_of`), facts);
});

test("test_listNameFacts_gives_the_facts_of_a_python_function", { timeout: 60000 }, () => {
    const files = { "a.py": "def valueOf():\n    return 1\n", "b.py": "from a import valueOf\n" };
    const { facts, filePath } = listFactsOfRepo(files, "a.py");
    assert.ok(facts.includes(`${filePath}:1 valueOf\n`), facts);
    assert.ok(facts.includes("b.py:1 from a import valueOf"), facts);
});

test("test_listNameFacts_marks_an_inner_python_function_and_not_a_decorated_one", { timeout: 60000 }, () => {
    const text = "def getValue():\n    def valueOf():\n        return 1\n    return valueOf()\n\n\n@getValue\ndef sizeOf():\n    return 2\n";
    const { facts, filePath } = listFactsOfRepo({ "a.py": text }, "a.py");
    assert.ok(facts.includes(`${filePath}:2 valueOf (inside another function: rename it by hand)`), facts);
    assert.ok(facts.includes(`${filePath}:8 sizeOf\n`), facts);
});

test("test_listNameFacts_shows_the_same_name_of_another_file_with_its_path", { timeout: 60000 }, () => {
    const text = "export function value_of(): number {\n    return 1;\n}\n";
    const { facts, filePath } = listFactsOfRepo({ "a.ts": text, "b.ts": text }, "a.ts");
    // The job holds the function of its own file. The other one shows as a line that holds the name.
    assert.ok(facts.includes(`${filePath}:1 value_of\n`), facts);
    assert.ok(facts.includes("b.ts:1 export function value_of"), facts);
});

test("test_listNameFacts_changes_no_file",{ timeout: 60000 }, () => {
    // Debt that the linter can repair by itself stays in the file.
    const text = "export function value_of(): string {\n  return 'a'\n}\n";
    const { filePath } = listFactsOfRepo({ "a.ts": text }, "a.ts");
    assert.equal(readFileSync(filePath, "utf8"), text);
});

test("test_listNameFacts_reads_the_line_number_from_the_file_as_it_is",{ timeout: 60000 }, () => {
    const { facts, filePath } = listFactsOfRepo({ "a.ts": "\n\n\nexport function value_of(): number {\n    return 1;\n}\n" }, "a.ts");
    assert.ok(facts.includes(`${filePath}:4 value_of`), facts);
});
