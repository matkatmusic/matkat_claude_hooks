#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getHelperModel, parseNewHelperArguments } from "./tmuxHelper.ts";

test("test_getHelperModel_uses_default_when_no_model_is_typed", () => {
    // No model was typed.  The model is the default helper model.
    assert.equal(getHelperModel("", "sonnet"), "sonnet");
});

test("test_getHelperModel_uses_typed_model", () => {
    // A model word was typed.  The model is the typed model.
    assert.equal(getHelperModel("haiku", "sonnet"), "haiku");
});

test("test_parseNewHelperArguments_reads_number_only", () => {
    // The text is only a number.  The helper count is that number and the model is empty.
    assert.deepEqual(parseNewHelperArguments("3"), { helperCount: 3, model: "" });
});

test("test_parseNewHelperArguments_reads_number_and_model", () => {
    // The text is a number and a model word. The count is the number.
    assert.deepEqual(parseNewHelperArguments("3 opus"), { helperCount: 3, model: "opus" });
});

test("test_parseNewHelperArguments_reads_model_only", () => {
    // The text is only a model word.  The helper count is 1 and the model is the word.
    assert.deepEqual(parseNewHelperArguments("opus"), { helperCount: 1, model: "opus" });
});

test("test_parseNewHelperArguments_reads_empty_text", () => {
    // The text is empty.  The helper count is 1 and the model is empty.
    assert.deepEqual(parseNewHelperArguments(""), { helperCount: 1, model: "" });
});

test("test_parseNewHelperArguments_throws_for_model_then_number", () => {
    // The text is a model word and then a number.  The function throws.
    function parseModelThenNumberArguments(): ReturnType<typeof parseNewHelperArguments> {
        return parseNewHelperArguments("opus 3");
    }
    assert.throws(parseModelThenNumberArguments);
});

test("test_parseNewHelperArguments_throws_for_zero", () => {
    // The number is 0.  The function throws.
    function parseZeroArguments(): ReturnType<typeof parseNewHelperArguments> {
        return parseNewHelperArguments("0");
    }
    assert.throws(parseZeroArguments);
});
