import { strict as assert } from "node:assert";
import { test } from "node:test";
import { listCommentedTitles } from "./testNamesPart2.ts";

test("test_a_title_in_a_line_comment_is_commented", () => {
    // one commented test and one live test
    const text = `// test("a", run);\ntest("b", run);\n`;
    assert.deepEqual(listCommentedTitles(text), ["a"]);
});

test("test_a_title_in_a_block_comment_is_commented", () => {
    // the test line itself has no comment mark
    const text = `/*\ntest("a", run);\n*/\n`;
    assert.deepEqual(listCommentedTitles(text), ["a"]);
});

test("test_test_text_in_a_single_quote_string_is_not_commented", () => {
    // the text is data
    assert.deepEqual(listCommentedTitles(`const sample = 'test("a", run);';\n`), []);
});

test("test_test_text_in_a_double_quote_string_is_not_commented", () => {
    // the text is data
    assert.deepEqual(listCommentedTitles(`const sample = "test('a', run);";\n`), []);
});

test("test_test_text_in_a_template_string_is_not_commented", () => {
    // a comment mark inside the template is data too
    assert.deepEqual(listCommentedTitles('const sample = `\n// test("a", run);\n`;\n'), []);
});

test("test_a_title_in_a_comment_inside_a_template_expression_is_commented", () => {
    // the expression holds a real comment
    assert.deepEqual(listCommentedTitles('const sample = `${value /* test("a", run) */}`;\n'), ["a"]);
});

test("test_a_title_on_the_next_comment_line_is_commented", () => {
    // the commented call is over two lines
    assert.deepEqual(listCommentedTitles(`// test(\n//     "a", run);\n`), ["a"]);
});
