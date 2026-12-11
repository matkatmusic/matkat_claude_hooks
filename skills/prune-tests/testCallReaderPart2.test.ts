import { test } from "node:test";
import { strict as assert } from "node:assert";
import ts from "typescript";
import type { SupportedCall } from "./testCallReader.ts";
import { readTestNode } from "./testCallReaderPart2.ts";

test("test_readTestNode_returns_the_title_of_a_test_call", () => {
    // Parse a source with one plain test call.
    const source = ts.createSourceFile("a.test.ts", "test('first', () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source) as SupportedCall;
    // The title is the text of the first argument.
    assert.equal(result.title, "first");
});

test("test_readTestNode_returns_the_statement_of_a_test_call", () => {
    // Parse a source with one plain test call.
    const source = ts.createSourceFile("a.test.ts", "test('first', () => {});", ts.ScriptTarget.Latest, true);
    const statement = source.statements[0] as ts.ExpressionStatement;
    // Read the call node.
    const result = readTestNode(statement.expression, source) as SupportedCall;
    // The statement is the one that holds the call.
    assert.equal(result.statement, statement);
});

test("test_readTestNode_reads_an_it_call_like_a_test_call", () => {
    // Parse a source with one it call.
    const source = ts.createSourceFile("a.test.ts", "it('second', () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source) as SupportedCall;
    // The title is the text of the first argument.
    assert.equal(result.title, "second");
});

test("test_readTestNode_keeps_an_empty_title", () => {
    // Parse a source with a test call that has an empty title.
    const source = ts.createSourceFile("a.test.ts", "test('', () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source) as SupportedCall;
    // The title is the empty text.
    assert.equal(result.title, "");
});

test("test_readTestNode_has_no_declaration_for_an_inline_function", () => {
    // Parse a source with an inline function as the test body.
    const source = ts.createSourceFile("a.test.ts", "test('a', () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source) as SupportedCall;
    // The result names no function declaration.
    assert.equal(result.declaration, undefined);
});

test("test_readTestNode_returns_the_declaration_of_a_named_function", () => {
    // Parse a source with a test that names a function declared in the file.
    const source = ts.createSourceFile("a.test.ts", "function checkA() {}\ntest('a', checkA);", ts.ScriptTarget.Latest, true);
    const call = (source.statements[1] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source) as SupportedCall;
    // The result holds the declaration of that function.
    assert.equal(result.declaration, source.statements[0]);
});

test("test_readTestNode_returns_a_text_when_the_function_is_not_in_the_file", () => {
    // Parse a source with a test that names a function that is not declared.
    const source = ts.createSourceFile("a.test.ts", "test('a', checkMissing);", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_a_text_when_the_call_has_no_function", () => {
    // Parse a source with a test call that has only a title.
    const source = ts.createSourceFile("a.test.ts", "test('a');", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});

test("test_readTestNode_returns_a_text_when_the_title_is_a_template_text", () => {
    // Parse a source with a test call that has a template text as title.
    const source = ts.createSourceFile("a.test.ts", "test(`a`, () => {});", ts.ScriptTarget.Latest, true);
    const call = (source.statements[0] as ts.ExpressionStatement).expression;
    // Read the call node.
    const result = readTestNode(call, source);
    // The result is a text.
    assert.equal(typeof result, "string");
});
