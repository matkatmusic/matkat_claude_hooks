import { test } from "node:test";
import { strict as assert } from "node:assert";
import { WorkType, getWorkTypeOfLine } from "./workTypes.ts";

// test("test_getWorkTypeOfLine_gives_missingTest_for_missing_test_line", () => {
//     // Step 1: a debt line with no line number that reports a missing test gives MissingTest.
//     assert.equal(getWorkTypeOfLine("/repo/src/a.ts: missing test"), WorkType.MissingTest);
// });
//
// test("test_getWorkTypeOfLine_gives_testName_for_both_test_name_messages", () => {
//     // Step 1: a test name that another file also has gives TestName.
//     assert.equal(getWorkTypeOfLine('/repo/a.test.ts:12: test name "adds" is also in b.test.ts: give this test a new name'), WorkType.TestName);
//     // Step 2: a test name that is two times in one file gives TestName.
//     assert.equal(getWorkTypeOfLine("/repo/a.test.ts:12: a test name is two times in this file: give this test a new name"), WorkType.TestName);
// });

test("test_getWorkTypeOfLine_gives_fileDoesNotParse_for_parse_error_lines", () => {
    // Step 1: the TypeScript parse error gives FileDoesNotParse.
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Parsing error: '}' expected."), WorkType.FileDoesNotParse);
    // Step 2: the Python syntax error gives FileDoesNotParse.
    assert.equal(getWorkTypeOfLine("/repo/a.py: invalid-syntax the file does not parse"), WorkType.FileDoesNotParse);
});

test("test_getWorkTypeOfLine_gives_longFile_for_split_line", () => {
    // Step 1: the split form of a long file line gives LongFile.
    assert.equal(getWorkTypeOfLine("/repo/src/a.ts: longer than the limit, 400 lines"), WorkType.LongFile);
});

test("test_getWorkTypeOfLine_gives_topLevelFileDebt_for_top_level_messages", () => {
    // Step 1: the global variable message gives TopLevelFileDebt.
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: No global variables: move the value into a function."), WorkType.TopLevelFileDebt);
    // Step 2: the top level code message gives TopLevelFileDebt.
    assert.equal(getWorkTypeOfLine("/repo/a.py:3: Write code inside functions. The top level allows only imports."), WorkType.TopLevelFileDebt);
    // Step 3: the main function message gives TopLevelFileDebt.
    assert.equal(getWorkTypeOfLine("/repo/a.ts:1: A file with a #! first line needs a main() function."), WorkType.TopLevelFileDebt);
});

test("test_getWorkTypeOfLine_gives_codeShape_for_eslint_shape_messages", () => {
    // Step 1: each TypeScript shape message gives CodeShape.
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Use a for loop that pushes into a named result array."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Name the regex as a const and the result as a boolean before the condition."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: One named boolean per side; combine them on their own line."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Put the condition in a named const before the if or while."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Break the chain: one call per line into a named variable."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Pass a named function, not an inline one."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Variable 'total' should be initialized on declaration."), WorkType.CodeShape);
});

test("test_getWorkTypeOfLine_gives_codeShape_for_python_shape_messages", () => {
    // Step 1: each shape message that only the Python checker writes gives CodeShape.
    assert.equal(getWorkTypeOfLine("/repo/a.py:3: Use a for loop that appends to a named list."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.py:3: Name the regex as a constant and the result as a boolean before the condition."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.py:3: Assign the call result to a named variable before the if."), WorkType.CodeShape);
    assert.equal(getWorkTypeOfLine("/repo/a.py:3: Put the condition in a named variable before the if."), WorkType.CodeShape);
});

test("test_getWorkTypeOfLine_gives_testDebt_for_test_messages", () => {
    // Step 1: a missing test gives TestDebt.
    assert.equal(getWorkTypeOfLine("/repo/src/a.ts: missing test"), WorkType.TestDebt);
    // Step 2: both test name messages give TestDebt.
    assert.equal(getWorkTypeOfLine('/repo/a.test.ts:12: test name "adds" is also in b.test.ts: give this test a new name'), WorkType.TestDebt);
    assert.equal(getWorkTypeOfLine("/repo/a.test.ts:12: a test name is two times in this file: give this test a new name"), WorkType.TestDebt);
    // Step 3: both test form messages give TestDebt.
    assert.equal(getWorkTypeOfLine('/repo/a.test.ts:3: A test file holds only imports and test("name", () => { ... }) calls.'), WorkType.TestDebt);
    assert.equal(getWorkTypeOfLine('/repo/a.test.ts:3: Write the test body inside test("name", () => { ... }). Do not pass a named function.'), WorkType.TestDebt);
});

test("test_getWorkTypeOfLine_gives_typeScriptOnly_for_unmatched_message_of_typescript_file", () => {
    // Step 1: a message with no type of its own in a .ts file gives TypeScriptOnly.
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Missing semicolon."), WorkType.TypeScriptOnly);
    // Step 2: the same in a .js file.
    assert.equal(getWorkTypeOfLine("/repo/a.js: Missing semicolon."), WorkType.TypeScriptOnly);
});

test("test_getWorkTypeOfLine_gives_pythonOnly_for_unmatched_message_of_python_file", () => {
    // Step 1: a ruff message in a .py file gives PythonOnly.
    assert.equal(getWorkTypeOfLine("/repo/a.py:3: F401 'os' imported but unused"), WorkType.PythonOnly);
});

test("test_getWorkTypeOfLine_gives_other_for_css_and_html_files", () => {
    // Step 1: a style sheet message gives Other.
    assert.equal(getWorkTypeOfLine("/repo/a.css:3: Unexpected empty block."), WorkType.Other);
    // Step 2: a page message gives Other.
    assert.equal(getWorkTypeOfLine("/repo/a.html:3: Move the style block to a separate .css file."), WorkType.Other);
});

test("test_WorkType_lists_the_types_in_priority_order", () => {
    // Step 1: the queue order is the order of the members.
    // const expected = ["fileDoesNotParse", "fileName", "longFile", "topLevelFileDebt", "functionName", "longFunction", "codeShape", "testDebt", "typeScriptOnly", "pythonOnly", "other", "fileNameByHand", "failingTest"];
    // const expected = ["fileDoesNotParse", "fileName", "longFile", "topLevelFileDebt", "functionName", "renameLeftover", "longFunction", "codeShape", "testDebt", "typeScriptOnly", "pythonOnly", "other", "fileNameByHand", "failingTest"];
    const expected = ["fileDoesNotParse", "fileName", "longFile", "topLevelFileDebt", "sameFunctionName", "functionName", "renameLeftover","longFunction", "codeShape", "testDebt", "typeScriptOnly", "pythonOnly", "other", "fileNameByHand", "failingTest"];
    assert.deepEqual(Object.values(WorkType), expected);
});

test("test_getWorkTypeOfLine_gives_longFile_for_line_count_line", () => {
    // Step 1: a file that is over the line limit gives LongFile.
    assert.equal(getWorkTypeOfLine("/repo/src/a.ts: 400 lines, the limit is 300"), WorkType.LongFile);
});

test("test_getWorkTypeOfLine_gives_fileName_for_bad_file_name_line", () => {
    // Step 1: a bad file name line with no rule message gives FileName.
    assert.equal(getWorkTypeOfLine("/repo/src/bad_name.ts: bad file name"), WorkType.FileName);
});

test("test_getWorkTypeOfLine_keeps_the_kind_of_name_and_length_messages", () => {
    // Step 1: the file name rule message gives FileName.
    assert.equal(getWorkTypeOfLine('/repo/bad_name.ts:1: The filename "bad_name.ts" does not match the "CAMEL_CASE" pattern'), WorkType.FileName);
    // Step 2: the function verb message gives FunctionName.
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Function names need a verb from FUNCTION_VERBS."), WorkType.FunctionName);
    // Step 3: the function length message gives LongFunction.
    assert.equal(getWorkTypeOfLine("/repo/a.ts:3: Function 'runAll' has too many lines (30). Maximum allowed is 15."), WorkType.LongFunction);
});

test("test_getWorkTypeOfLine_gives_other_for_long_comment_line", () => {
    // Step 1: a long comment has no work type of its own, so it gives Other.
    assert.equal(getWorkTypeOfLine("/repo/src/a.ts:3: long comment"), WorkType.Other);
    // // Step 2: a debt kind with no work type of its own also gives Other.
    // assert.equal(getWorkTypeOfLine("/repo/src/a.ts:3: No global variables: move the value into a function."), WorkType.Other);
});
