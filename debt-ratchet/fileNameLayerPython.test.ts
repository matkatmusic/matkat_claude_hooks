#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildFileNameLog } from "./fileNameLayer.ts";
import { setUpFolderWithFiles } from "./fileNameLayerPythonTestHelpers.ts";

test("test_hyphenated_python_file_name_is_reported", async () => {
    // A temp folder has my-tool.py.
    const { folder, filePaths } = setUpFolderWithFiles(["my-tool.py"]);
    // buildFileNameLog([path], folder) has files[path] equal to 1 and total 1.
    const log = await buildFileNameLog(filePaths, folder);
    assert.equal(log?.files[filePaths[0]], 1);
    assert.equal(log?.total, 1);
});

test("test_camel_case_python_file_names_give_no_log", async () => {
    // A temp folder has myTool.py, __init__.py and test_myTool.py.
    const { folder, filePaths } = setUpFolderWithFiles(["myTool.py", "__init__.py", "test_myTool.py"]);
    // buildFileNameLog returns undefined.
    const log = await buildFileNameLog(filePaths, folder);
    assert.equal(log, undefined);
});

test("test_python_file_name_with_underscores_is_reported", async () => {
    // buildFileNameLog on my_tool.py has total 1.
    const { folder, filePaths } = setUpFolderWithFiles(["my_tool.py"]);
    const log = await buildFileNameLog(filePaths, folder);
    assert.equal(log?.total, 1);
});

test("test_private_python_file_name_is_reported", async () => {
    // buildFileNameLog on _helpers.py has total 1.
    const { folder, filePaths } = setUpFolderWithFiles(["_helpers.py"]);
    const log = await buildFileNameLog(filePaths, folder);
    assert.equal(log?.total, 1);
});

test("test_python_file_name_with_a_second_dot_is_reported", async () => {
    // The stem of my.tool.py is my.tool, not my.
    const { folder, filePaths } = setUpFolderWithFiles(["my.tool.py"]);
    const log = await buildFileNameLog(filePaths, folder);
    assert.equal(log?.total, 1);
});
