#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isNoInputsOutput, listTsconfigPaths, parseTypeErrors } from "./typeChecks.ts";
import { createFixtureRepo } from "./typeChecksTestHelpers.ts";

test("test_tsconfig_without_input_files_gives_no_errors", () => {
    // the output of a tsconfig with no input files is the no-inputs case
    assert.equal(isNoInputsOutput("error TS18003: x\n"), true);
    // the no-inputs line gives no error entry
    assert.deepEqual(parseTypeErrors("/repo/tsconfig.json", "error TS18003: x\n"), []);
    // another error with no file is not
    assert.equal(isNoInputsOutput("error TS5058: x\n"), false);
    // no inputs together with another error is not
    assert.equal(isNoInputsOutput("error TS18003: x\nerror TS2688: y\n"), false);
});

test("test_tracked_tsconfig_is_listed", () => {
    const repo = createFixtureRepo();
    // list the tsconfig files of the repo
    const paths = listTsconfigPaths(repo);
    // the tracked file is in the list, as an absolute path
    assert.equal(paths.includes(`${repo}/app/tsconfig.json`), true);
    // a tracked file that is gone from the disk is not in the list
    assert.equal(paths.includes(`${repo}/gone/tsconfig.json`), false);
});

test("test_tsconfig_under_claude_plugin_folder_is_skipped", () => {
    const repo = createFixtureRepo();
    // list the tsconfig files of the repo
    const paths = listTsconfigPaths(repo);
    // only the two files outside the .claude-plugin folder stay
    assert.deepEqual(paths, [`${repo}/app/tsconfig.json`, `${repo}/library/tsconfig.json`]);
});

test("test_tsconfig_of_a_submodule_is_listed", () => {
    const repo = createFixtureRepo();
    // list the tsconfig files of the repo
    const paths = listTsconfigPaths(repo);
    // the file inside the submodule is in the list
    assert.equal(paths.includes(`${repo}/library/tsconfig.json`), true);
});

test("test_error_line_gives_file_line_and_message", () => {
    // parse one error line of tsc
    const errors = parseTypeErrors("/repo/tsconfig.json", "a (1).ts(12,5): error TS2322: bad type\n");
    // the entry holds the tsconfig, the file, the line and the text
    assert.deepEqual(errors, [{ tsconfigPath: "/repo/tsconfig.json", filePath: "/repo/a (1).ts", line: 12, code: "TS2322", message: "bad type" }]);
});

test("test_line_without_an_error_code_is_skipped", () => {
    // parse one error line between a continuation line, an error with no file and a plain line
    const output = "a.ts(1,1): error TS2322: x\n  Type 'a' is not 'b'.\nerror TS5058: y\nb.ts(2,2): note\n";
    const errors = parseTypeErrors("/repo/tsconfig.json", output);
    // only the two error lines give an entry
    assert.equal(errors.length, 2);
});

test("test_error_without_a_file_is_kept_under_the_tsconfig_path", () => {
    // parse an error that names no file
    const errors = parseTypeErrors("/repo/tsconfig.json", "error TS2688: y\n");
    // the entry is under the tsconfig
    assert.deepEqual(errors, [{ tsconfigPath: "/repo/tsconfig.json", filePath: "/repo/tsconfig.json", line: 0, code: "TS2688", message: "y" }]);
});

test("test_file_path_is_resolved_against_the_tsconfig_folder", () => {
    // parse a file path that goes up from the tsconfig folder
    const errors = parseTypeErrors("/repo/app/tsconfig.json", "../lib/a.ts(1,1): error TS1005: x\n");
    // the path starts at the tsconfig folder
    assert.equal(errors[0]?.filePath, "/repo/lib/a.ts");
});
