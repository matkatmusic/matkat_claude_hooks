#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { applyRuffFix } from "./debtPython.ts";
import { writePythonSample } from "./debtPythonFixTestHelpers.ts";

test("test_ruff_fix_rewrites_two_space_indent_to_four", () => {
    // write a function with 2-space indent
    const sample = writePythonSample("sample.py", "def getOne():\n  return 1\n");
    // expect true and 4-space indent in the file
    assert.equal(applyRuffFix(sample.filePath, sample.folder), true);
    assert.equal(readFileSync(sample.filePath, "utf8"), "def getOne():\n    return 1\n");
});

test("test_ruff_fix_returns_false_on_a_second_run", () => {
    // call applyRuffFix two times on one file
    const sample = writePythonSample("sample.py", "def getOne():\n  return 1\n");
    applyRuffFix(sample.filePath, sample.folder);
    // expect false from the second call
    assert.equal(applyRuffFix(sample.filePath, sample.folder), false);
});

test("test_ruff_fix_removes_an_unused_import", () => {
    // write a file with import os that nothing uses
    const sample = writePythonSample("sample.py", "import os\n\nprint(1)\n");
    // expect true and no import line
    assert.equal(applyRuffFix(sample.filePath, sample.folder), true);
    assert.doesNotMatch(readFileSync(sample.filePath, "utf8"), /import os/);
});

test("test_ruff_fix_keeps_an_unused_import_in_an_init_file", () => {
    // write __init__.py with import os that nothing uses
    const sample = writePythonSample("__init__.py", "import os\n");
    // expect the import line to stay
    applyRuffFix(sample.filePath, sample.folder);
    assert.equal(readFileSync(sample.filePath, "utf8"), "import os\n");
});

test("test_ruff_fix_writes_double_quotes", () => {
    // write a function that returns 'one'
    const sample = writePythonSample("sample.py", "def getOne():\n    return 'one'\n");
    applyRuffFix(sample.filePath, sample.folder);
    // expect "one" in the file
    assert.match(readFileSync(sample.filePath, "utf8"), /"one"/);
});

test("test_ruff_fix_leaves_a_file_that_is_not_utf_8", () => {
    // write bytes that are not UTF-8, so ruff gives E902
    const sample = writePythonSample("sample.py", "");
    writeFileSync(sample.filePath, Buffer.from([0xff, 0xfe, 0x41, 0x0a]));
    // expect false and the same bytes
    assert.equal(applyRuffFix(sample.filePath, sample.folder), false);
    assert.deepEqual(readFileSync(sample.filePath), Buffer.from([0xff, 0xfe, 0x41, 0x0a]));
});

test("test_ruff_fix_throws_when_the_format_run_fails", () => {
    // a read-only file that needs a new layout
    const sample = writePythonSample("sample.py", "def getOne():\n  return 1\n");
    chmodSync(sample.filePath, 0o444);
    // expect the ruff format error
    const applyToReadOnlyFile = applyRuffFix.bind(null, sample.filePath, sample.folder);
    assert.throws(applyToReadOnlyFile, /sample\.py/);
});

test("test_ruff_fix_does_not_wrap_a_101_character_line", () => {
    // write a function with one 101 character call line
    const longLine = "    return read_settings_arguments(get_default_settings_file(), parser.format_help(), extra_argument)\n";
    assert.equal(longLine.length - 1, 101);
    const text = `def getValue():\n${longLine}`;
    const sample = writePythonSample("sample.py", text);
    // expect false and the same text, so the line count stays 2
    assert.equal(applyRuffFix(sample.filePath, sample.folder), false);
    assert.equal(readFileSync(sample.filePath, "utf8"), text);
});

test("test_ruff_fix_joins_a_call_wrapped_over_3_lines_into_one_line", () => {
    // write a call wrapped over 3 lines with no trailing comma
    const wrappedText = "def getValue():\n    return read_settings_arguments(\n        get_default_settings_file(), parser.format_help(), extra_argument\n    )\n";
    const sample = writePythonSample("sample.py", wrappedText);
    // expect true and the 101 character call on one line
    assert.equal(applyRuffFix(sample.filePath, sample.folder), true);
    assert.equal(readFileSync(sample.filePath, "utf8"), "def getValue():\n    return read_settings_arguments(get_default_settings_file(), parser.format_help(), extra_argument)\n");
});

test("test_ruff_fix_leaves_a_file_with_a_syntax_error", () => {
    // write def getBroken(
    const sample = writePythonSample("sample.py", "def getBroken(\n");
    // expect false and the same text
    assert.equal(applyRuffFix(sample.filePath, sample.folder), false);
    assert.equal(readFileSync(sample.filePath, "utf8"), "def getBroken(\n");
});
