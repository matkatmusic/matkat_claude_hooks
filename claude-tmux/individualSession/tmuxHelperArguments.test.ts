#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getHelperModel, parseNewHelperArguments } from "./tmuxHelper.ts";

function test_assertHelperModelUsesDefaultWhenNoModelIsTyped(): void {
    // No model was typed.  The model is the default helper model.
    assert.equal(getHelperModel("", "sonnet"), "sonnet");
}

function test_assertHelperModelUsesTypedModel(): void {
    // A model word was typed.  The model is the typed model.
    assert.equal(getHelperModel("haiku", "sonnet"), "haiku");
}

function test_assertNewHelperArgumentsReadNumberOnly(): void {
    // The text is only a number.  The helper count is that number and the model is empty.
    assert.deepEqual(parseNewHelperArguments("3"), { helperCount: 3, model: "" });
}

function test_assertNewHelperArgumentsReadNumberAndModel(): void {
    // The text is a number and a model word. The count is the number.
    assert.deepEqual(parseNewHelperArguments("3 opus"), { helperCount: 3, model: "opus" });
}

function test_assertNewHelperArgumentsReadModelOnly(): void {
    // The text is only a model word.  The helper count is 1 and the model is the word.
    assert.deepEqual(parseNewHelperArguments("opus"), { helperCount: 1, model: "opus" });
}

function test_assertNewHelperArgumentsReadEmptyText(): void {
    // The text is empty.  The helper count is 1 and the model is empty.
    assert.deepEqual(parseNewHelperArguments(""), { helperCount: 1, model: "" });
}

function parseModelThenNumberArguments(): ReturnType<typeof parseNewHelperArguments> {
    return parseNewHelperArguments("opus 3");
}

function test_assertNewHelperArgumentsThrowForModelThenNumber(): void {
    // The text is a model word and then a number.  The function throws.
    assert.throws(parseModelThenNumberArguments);
}

function parseZeroArguments(): ReturnType<typeof parseNewHelperArguments> {
    return parseNewHelperArguments("0");
}

function test_assertNewHelperArgumentsThrowForZero(): void {
    // The number is 0.  The function throws.
    assert.throws(parseZeroArguments);
}

function registerModelAndArgumentTests(): void {
    test("test_getHelperModel_uses_default_when_no_model_is_typed", test_assertHelperModelUsesDefaultWhenNoModelIsTyped);
    test("test_getHelperModel_uses_typed_model", test_assertHelperModelUsesTypedModel);
    test("test_parseNewHelperArguments_reads_number_only", test_assertNewHelperArgumentsReadNumberOnly);
    test("test_parseNewHelperArguments_reads_number_and_model", test_assertNewHelperArgumentsReadNumberAndModel);
    test("test_parseNewHelperArguments_reads_model_only", test_assertNewHelperArgumentsReadModelOnly);
    test("test_parseNewHelperArguments_reads_empty_text", test_assertNewHelperArgumentsReadEmptyText);
    test("test_parseNewHelperArguments_throws_for_model_then_number", test_assertNewHelperArgumentsThrowForModelThenNumber);
    test("test_parseNewHelperArguments_throws_for_zero", test_assertNewHelperArgumentsThrowForZero);
}

function main(): void {
    registerModelAndArgumentTests();
}

if (import.meta.main) {
    main();
}
