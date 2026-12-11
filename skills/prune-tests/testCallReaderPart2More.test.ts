import { test } from "node:test";
import { strict as assert } from "node:assert";
import ts from "typescript";
import { readTestNode } from "./testCallReaderPart2.ts";

test("test_readTestNode_returns_a_text_when_the_call_has_no_arguments", () => {
    // Parse a source with a test call that has no arguments.
    const source = ts.createSourceFile("a.test.ts", "test();", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_a_text_when_the_call_is_the_body_of_an_if", () => {
    // Parse a source where the test call is the whole body of an if.
    const source = ts.createSourceFile("a.test.ts", "if (isSlow)\n    test('a', () => {});", ts.ScriptTarget.Latest, true);
    const statement = (source.statements[0] as ts.IfStatement).thenStatement as ts.ExpressionStatement;
    // Read the call node.
    const result = readTestNode(statement.expression, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_a_text_when_the_call_shares_a_line_with_other_code", () => {
    // Parse a source where another statement is on the line of the test call.
    const source = ts.createSourceFile("a.test.ts", "run(); test('a', () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[1] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_a_text_when_the_call_holds_a_line_separator_character", () => {
    // Parse a source where the call holds the character 0x2028.
    const separator = String.fromCharCode(0x2028);
    const source = ts.createSourceFile("a.test.ts", `test('a', () => { run('x${separator}y'); });`, ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_a_text_for_a_skip_form", () => {
    // Parse a source with a skipped test.
    const source = ts.createSourceFile("a.test.ts", "test.skip('a', () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_a_text_for_a_describe_block", () => {
    // Parse a source with a describe block.
    const source = ts.createSourceFile("a.test.ts", "describe('group', () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_undefined_for_a_call_that_is_not_a_test", () => {
    // Parse a source with a call to another function.
    const source = ts.createSourceFile("a.test.ts", "run('a');", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is undefined.
    assert.equal(result, undefined);
});

test("test_readTestNode_returns_undefined_for_a_method_named_next", () => {
    // Parse a source with an iterator call.
    const source = ts.createSourceFile("a.test.ts", "it.next();", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is undefined.
    assert.equal(result, undefined);
});

test("test_readTestNode_returns_undefined_for_a_node_that_is_not_a_call", () => {
    // Parse a source with only a name.
    const source = ts.createSourceFile("a.test.ts", "value;", ts.ScriptTarget.Latest, true);
    const name = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the name node.
    const result = readTestNode(name, source);
    // The result is undefined.
    assert.equal(result, undefined);
});
