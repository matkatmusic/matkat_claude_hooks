// What the Python check command prints and how it exits.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeDebtCheck } from "./checkDebtTestHelpers.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";

test("test_a_file_that_does_not_parse_exits_1", () => {
    const folder = createFolder({ "sample.py": "def (:\n" });
    const result = executeDebtCheck(`${folder}/sample.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("does not parse"), result.stdout);
});

test("test_the_json_flag_prints_each_item_with_its_group", () => {
    const folder = createFolder({ "sample.py": "def (:\n" });
    const result = executeDebtCheck("--all", "--json", `${folder}/sample.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(JSON.parse(result.stdout)[0].group, "unparsed");
});

test("test_a_file_with_only_a_long_comment_prints_its_line_and_not_its_text", () => {
    const longComment = `# ${"word ".repeat(30).trim()}`;
    const folder = createFolder({ "sample.py": `def getOne():\n    ${longComment}\n    return 1\n` });
    const result = executeDebtCheck(`${folder}/sample.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    const printedLine = result.stdout.match(/^ +line (\d+)$/m);
    assert.ok(printedLine, result.stdout);
    assert.ok(readFileSync(`${folder}/sample.py`, "utf8").split("\n")[Number(printedLine[1]) - 1].includes("# word"));
    assert.equal(result.stdout.includes("word word"), false, result.stdout);
});

test("test_a_module_level_message_prints_the_line_text", () => {
    const folder = createFolder({ "sample.py": "total = 1\n" });
    const result = executeDebtCheck(`${folder}/sample.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("line 1 total = 1"), result.stdout);
});

test("test_the_form_only_flag_ignores_other_debt", () => {
    const folder = createFolder({ "test_sample.py": "def test_one():\n    total = 1\n    assert total == 1\n\n\n# c\ndef test_two():\n    assert [n for n in range(2)]\n" });
    const result = executeDebtCheck("--kind", "testForm", `${folder}/test_sample.py`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.stdout, "");
});

test("test_the_form_only_flag_prints_a_form_message", () => {
    const folder = createFolder({ "test_sample.py": "def getOne():\n    return 1\n" });
    const result = executeDebtCheck("--kind", "testForm", `${folder}/test_sample.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("line 1 getOne"), result.stdout);
});

test("test_a_test_helpers_file_is_checked_as_a_source_file", () => {
    const folder = createFolder({ "sampleTestHelpers.py": "# test-helpers\ndef totals():\n    return 1\n" });
    const result = executeDebtCheck(`${folder}/sampleTestHelpers.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("line 2 totals"), result.stdout);
});

test("test_two_paths_group_by_file", () => {
    const folder = createFolder({ "one.py": "def totals():\n    return 1\n", "two.py": "def sums():\n    return 1\n" });
    const result = executeDebtCheck(`${folder}/one.py`, `${folder}/two.py`);
    assert.ok(result.stdout.indexOf(`${folder}/one.py`) < result.stdout.indexOf(`${folder}/two.py`), result.stdout);
});

test("test_a_test_name_of_another_file_is_printed", () => {
    const folder = createFolder({ "test_one.py": "def test_same():\n    assert True\n", "test_two.py": "def test_same():\n    assert True\n" });
    const result = executeDebtCheck(`${folder}/test_two.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("test_one.py"), result.stdout);
});

test("test_a_crash_of_the_program_exits_3", () => {
    // no git repo holds the file, so the program throws
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/debt-check-no-repo-`));
    writeFileSync(`${folder}/sample.py`, "total = 1\n");
    const result = executeDebtCheck(`${folder}/sample.py`);
    assert.equal(result.status, 3, result.stdout + result.stderr);
});
