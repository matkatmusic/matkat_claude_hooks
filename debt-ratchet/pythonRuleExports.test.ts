#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { scanSourceText, listMessagesWithText } from "./lintRuleTestHelper.ts";

test("test_eslint_config_exports_the_function_length_limit", () => {
    // require ./eslint.config.js
    const { MAX_FUNCTION_LINES } = require("./eslint.config.js");
    // expect MAX_FUNCTION_LINES to be 15
    assert.equal(MAX_FUNCTION_LINES, 15);
});

test("test_typescript_allowed_names_still_pass_the_name_rule", () => {
    // scanSourceText a .ts source with functions toJSON and pieces
    const messages = scanSourceText("subject.ts", "export function toJSON() {}\nexport function pieces() {}\n");
    // expect one function name message, for pieces
    const nameMessages = listMessagesWithText(messages, "Function names need a verb");
    assert.equal(nameMessages.length, 1);
    assert.equal(nameMessages[0].line, 2);
});
