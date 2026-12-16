// The debt check that a fix helper runs on its .py files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { executeDebtCheck } from "./checkDebtTestHelpers.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";

test("test_checkPythonDebt_exits_1_for_a_file_with_debt", () => {
    // temp git repo with a function named totals
    const folder = createFolder({ "sample.py": "def getOne():\n    return 1\n\n\ndef totals():\n    return 2\n" });
    // spawn the script
    const result = executeDebtCheck(`${folder}/sample.py`);
    // assert status 1 and the line number in the output
    assert.equal(result.status, 1, result.stderr);
    // assert.ok(result.stdout.includes(`${folder}/sample.py:5:`), result.stdout);
    assert.ok(result.stdout.includes(`${folder}/sample.py`), result.stdout);
    assert.ok(result.stdout.includes("line 5 totals"), result.stdout);
});

test("test_checkPythonDebt_exits_0_for_a_clean_file", () => {
    // clean file
    const folder = createFolder({ "sample.py": "def getOne():\n    return 1\n" });
    // assert status 0
    const result = executeDebtCheck(`${folder}/sample.py`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
});

test("test_checkPythonDebt_exits_2_for_a_missing_path", () => {
    // a path that does not exist
    const missingPath = `${createFolder({})}/missing.py`;
    const result = executeDebtCheck(missingPath);
    // assert status 2
    assert.equal(result.status, 2, result.stderr);
    assert.ok(result.stdout.includes(missingPath), result.stdout);
});

test("test_checkPythonDebt_removes_an_unused_import_before_it_counts", () => {
    // a clean file plus one unused import
    const folder = createFolder({ "sample.py": "import os\n\n\ndef getOne():\n    return 1\n" });
    const result = executeDebtCheck(`${folder}/sample.py`);
    // assert status 0 and no import line in the file
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(readFileSync(`${folder}/sample.py`, "utf8"), /import os/);
});

// A .ts path now has its own check, so the "no Python check" note is gone.
// test("test_checkPythonDebt_exits_0_for_a_file_that_is_not_python", () => {
//     // a TypeScript file
//     const folder = createFolder({ "sample.ts": "export const one = 1;\n" });
//     const result = executeDebtCheck(`${folder}/sample.ts`);
//     // assert the note and status 0
//     assert.equal(result.status, 0, result.stderr);
//     assert.ok(result.stdout.includes(`no Python check for ${folder}/sample.ts`), result.stdout);
// });

test("test_a_typescript_file_with_debt_exits_1", () => {
    const folder = createFolder({ "sample.ts": "export function totals(): void {\n}\n" });
    const result = executeDebtCheck(`${folder}/sample.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("line 1 totals"), result.stdout);
});

test("test_a_clean_typescript_file_prints_nothing", () => {
    const folder = createFolder({ "sample.ts": "export function getOne(): number {\n    return 1;\n}\n" });
    const result = executeDebtCheck(`${folder}/sample.ts`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.stdout, "");
});

test("test_a_typescript_path_and_a_python_path_print_in_one_command", () => {
    const folder = createFolder({ "sample.ts": "export function totals(): void {\n}\n", "other.py": "def sums():\n    return 1\n" });
    const result = executeDebtCheck(`${folder}/sample.ts`, `${folder}/other.py`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("line 1 totals"), result.stdout);
    assert.ok(result.stdout.includes("line 1 sums"), result.stdout);
});

// Off: the scan counts no debt in such a file, and the prompt tells a helper to add each file it changed.
// test("test_a_path_of_a_kind_that_the_scan_does_not_take_exits_3", () => {
//     const folder = createFolder({ "sample.js": "", "sample.json": "{}\n", "sample.tsx": "" });
//     assert.equal(executeDebtCheck(`${folder}/sample.js`).status, 3);
//     assert.equal(executeDebtCheck(`${folder}/sample.json`).status, 3);
//     assert.equal(executeDebtCheck(`${folder}/sample.tsx`).status, 3);
// });

test("test_paths_of_kinds_that_the_scan_does_not_take_print_nothing_and_stay", () => {
    const script = "var one = 1\n";
    const folder = createFolder({ "sample.js": script, "sample.json": "{}\n", "sample.md": "# one\n", "sample.tsx": script });
    const result = executeDebtCheck(`${folder}/sample.js`, `${folder}/sample.json`, `${folder}/sample.md`, `${folder}/sample.tsx`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.stdout, "");
    assert.equal(readFileSync(`${folder}/sample.js`, "utf8"), script);
    assert.equal(readFileSync(`${folder}/sample.tsx`, "utf8"), script);
});

test("test_a_json_path_next_to_a_typescript_path_prints_only_the_typescript_messages", () => {
    const folder = createFolder({ "sample.json": "{}\n", "sample.ts": "export function totals(): void {\n}\n" });
    const result = executeDebtCheck(`${folder}/sample.json`, `${folder}/sample.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("line 1 totals"), result.stdout);
    assert.equal(result.stdout.includes("sample.json"), false, result.stdout);
});

test("test_a_missing_path_exits_2_before_any_write", () => {
    // eslint can repair this file, so a write would change it
    const source = "export function getOne(): number {\n    var one = 1;\n    return one;\n}\n";
    const folder = createFolder({ "sample.ts": source });
    const result = executeDebtCheck(`${folder}/sample.ts`, `${folder}/missing.json`);
    assert.equal(result.status, 2, result.stdout + result.stderr);
    assert.equal(readFileSync(`${folder}/sample.ts`, "utf8"), source);
});

test("test_test_form_only_prints_only_the_form_message_of_a_typescript_test_file", () => {
    const folder = createFolder({ "sample.test.ts": "import { test } from \"node:test\";\nexport const total = 1;\ntest(\"one\", () => {});\n" });
    const result = executeDebtCheck("--kind", "testForm", `${folder}/sample.test.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes("A test file holds only imports"), result.stdout);
    assert.equal(result.stdout.includes("No global variables"), false, result.stdout);
});

test("test_test_form_only_keeps_a_typescript_file_that_does_not_parse", () => {
    const folder = createFolder({ "sample.test.ts": "test( {\n" });
    const result = executeDebtCheck("--kind", "testForm", `${folder}/sample.test.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
});

test("test_css_and_html_files_with_debt_print_in_one_batch", { timeout: 20000 }, () => {
    // the HTML file has no title, and no fix can add one
    const html = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n</head>\n<body></body>\n</html>\n";
    const folder = createFolder({ "sample.css": "a {}\n", "sample.html": html });
    const result = executeDebtCheck(`${folder}/sample.css`, `${folder}/sample.html`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stdout.includes(`${folder}/sample.css`), result.stdout);
    assert.ok(result.stdout.includes(`${folder}/sample.html`), result.stdout);
});

test("test_clean_css_and_html_files_print_nothing", { timeout: 20000 }, () => {
    const html = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>One</title>\n</head>\n<body></body>\n</html>\n";
    const folder = createFolder({ "sample.css": "a {\n    color: red;\n}\n", "sample.html": html });
    const result = executeDebtCheck(`${folder}/sample.css`, `${folder}/sample.html`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.stdout, "");
});

test("test_all_prints_60_messages_and_no_waiting_line", () => {
    const functions: string[] = [];
    for (let i = 10; i < 70; i++)
        functions.push(`export function thing${i}(): void {\n}\n`);
    const folder = createFolder({ "sample.ts": functions.join("") });
    const result = executeDebtCheck("--all", `${folder}/sample.ts`);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.equal(result.stdout.split("    line ").length - 1, 60);
    assert.equal(result.stdout.includes("more after these"), false);
});

test("test_all_and_test_form_only_work_together_in_both_orders", { timeout: 20000 }, () => {
    // 30 form messages, plus 30 name messages that the form flag hides
    const functions: string[] = [];
    for (let i = 10; i < 40; i++)
        functions.push(`function thing${i}(): void {\n}\n`);
    const folder = createFolder({ "sample.test.ts": functions.join("") });
    const first = executeDebtCheck("--all", "--kind", "testForm", `${folder}/sample.test.ts`);
    const second = executeDebtCheck("--kind", "testForm", `${folder}/sample.test.ts`, "--all");
    assert.equal(first.status, 1, first.stdout + first.stderr);
    assert.equal(first.stdout.split("    line ").length - 1, 30);
    assert.equal(first.stdout.includes("Function names need a verb"), false);
    assert.equal(second.stdout, first.stdout);
});

test("test_test_form_only_prints_nothing_for_css_and_html", { timeout: 20000 }, () => {
    const folder = createFolder({ "sample.css": "a {}\n", "sample.html": "<div></div>\n" });
    const result = executeDebtCheck("--kind", "testForm", `${folder}/sample.css`, `${folder}/sample.html`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.stdout, "");
});
