#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
// import { executePythonChecks, listPythonLeftForYouLines, parsePyrightErrors } from "./pythonChecks.ts";
import { executePythonChecks, parsePyrightErrors } from "./pythonChecks.ts";

// The sketch has no "left for you" lines: listPythonLeftForYouLines is out of use.
// test("test_listPythonLeftForYouLines_names_the_missing_checker", () => {
//     const repo = realpathSync(mkdtempSync(`${tmpdir()}/python checks-`));
//     writeFileSync(`${repo}/good.py`, "");
//     const lines = listPythonLeftForYouLines([`${repo}/good.py`], false);
//     assert.equal(lines.length, 1);
//     assert.ok(lines[0].startsWith("left for you:"));
// });
//
// test("test_listPythonLeftForYouLines_is_empty_with_pyright", () => {
//     const repo = realpathSync(mkdtempSync(`${tmpdir()}/python checks-`));
//     writeFileSync(`${repo}/good.py`, "");
//     assert.deepEqual(listPythonLeftForYouLines([`${repo}/good.py`], true), []);
// });
//
// test("test_listPythonLeftForYouLines_names_a_file_that_does_not_parse", () => {
//     const repo = realpathSync(mkdtempSync(`${tmpdir()}/python checks-`));
//     writeFileSync(`${repo}/broken.py`, "def getBroken(\n");
//     const lines = listPythonLeftForYouLines([`${repo}/broken.py`], true);
//     assert.equal(lines.length, 1);
//     assert.ok(lines[0].startsWith("left for you:"));
//     assert.ok(lines[0].includes(`${repo}/broken.py`));
// });
//
// test("test_listPythonLeftForYouLines_says_nothing_with_no_python_file", () => {
//     assert.deepEqual(listPythonLeftForYouLines([], false), []);
// });

test("test_parsePyrightErrors_gives_one_based_lines", () => {
    // pass JSON with one error at line 3
    const diagnostic = { file: "/repo/a.py", severity: "error", message: "bad name", range: { start: { line: 3 } }, rule: "reportX" };
    const errors = parsePyrightErrors("/repo", JSON.stringify({ generalDiagnostics: [diagnostic] }));
    // assert line is 4, with file, code and message
    assert.deepEqual(errors, [{ tsconfigPath: "/repo", filePath: "/repo/a.py", line: 4, code: "reportX", message: "bad name" }]);
});

test("test_parsePyrightErrors_skips_warnings", () => {
    // pass JSON with one warning
    const diagnostic = { file: "/repo/a.py", severity: "warning", message: "unused", range: { start: { line: 0 } } };
    const errors = parsePyrightErrors("/repo", JSON.stringify({ generalDiagnostics: [diagnostic] }));
    // assert an empty list
    assert.deepEqual(errors, []);
});

test("test_parsePyrightErrors_gives_a_code_to_a_message_with_no_rule", () => {
    // pass an error with no rule field
    const diagnostic = { file: "/repo/a.py", severity: "error", message: "bad syntax", range: { start: { line: 0 } } };
    const errors = parsePyrightErrors("/repo", JSON.stringify({ generalDiagnostics: [diagnostic] }));
    // assert code is pyrightSyntax
    assert.equal(errors[0].code, "pyrightSyntax");
});

test("test_executePythonChecks_reports_a_missing_name_import", { timeout: 60000 }, async () => {
    // write a.py that imports a name that b.py does not have
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/python checks-`));
    writeFileSync(`${repo}/b.py`, "present = 1\n");
    writeFileSync(`${repo}/a.py`, "from b import missing\n");
    // run with hasPyright true
    const errors = await executePythonChecks(repo, [`${repo}/a.py`, `${repo}/b.py`], true);
    // assert one error on a.py
    assert.equal(errors.length, 1);
    assert.equal(errors[0].filePath, `${repo}/a.py`);
});

test("test_executePythonChecks_reports_a_syntax_error_without_pyright", { timeout: 60000 }, async () => {
    // write a file with `def (:` on line 1
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/python checks-`));
    writeFileSync(`${repo}/broken.py`, "def (:\n");
    // run with hasPyright false
    const errors = await executePythonChecks(repo, [`${repo}/broken.py`], false);
    // assert one error with line 1 and code SyntaxError
    assert.equal(errors.length, 1);
    assert.equal(errors[0].line, 1);
    assert.equal(errors[0].code, "SyntaxError");
    // assert the message starts with the repo-relative path
    assert.ok(errors[0].message.startsWith("broken.py: "));
});

test("test_executePythonChecks_does_not_run_a_file_without_pyright", { timeout: 60000 }, async () => {
    // write a file that creates a marker file at the top level
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/python checks-`));
    writeFileSync(`${repo}/writer.py`, `open(${JSON.stringify(`${repo}/marker`)}, "w")\n`);
    // run with hasPyright false
    const errors = await executePythonChecks(repo, [`${repo}/writer.py`], false);
    // assert no error and no marker file
    assert.deepEqual(errors, []);
    assert.equal(existsSync(`${repo}/marker`), false);
});

test("test_executePythonChecks_does_not_run_an_ast_file_of_the_project", { timeout: 60000 }, async () => {
    // The project root holds its own ast.py, which creates a marker file.
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/python checks-`));
    writeFileSync(`${repo}/ast.py`, `open(${JSON.stringify(`${repo}/marker`)}, "w")\n`);
    writeFileSync(`${repo}/broken.py`, "def (:\n");
    // run with hasPyright false
    const errors = await executePythonChecks(repo, [`${repo}/broken.py`], false);
    // assert one error and no marker file
    assert.equal(errors.length, 1);
    assert.equal(existsSync(`${repo}/marker`), false);
});

test("test_executePythonChecks_gives_nothing_for_no_files", async () => {
    // run with an empty list
    const errors = await executePythonChecks("/repo", [], true);
    // assert an empty list
    assert.deepEqual(errors, []);
});
