#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildHookOutput } from "./output.ts";

function test_assert_buildHookOutput_returns_empty_string_when_nothing_was_collected(): void {
    // Build the output for a Stop event with no reasons, contexts or messages.
    const result = buildHookOutput("Stop", [], [], [], [], "none", undefined, false);
    // The result is an empty string.
    assert.equal(result, "");
}

function test_assert_buildHookOutput_returns_block_decision_for_a_Stop_event_with_reasons(): void {
    // Build the output for a Stop event with two reasons.
    const result = buildHookOutput("Stop", ["first", "second"], [], [], [], "none", undefined, false);
    // The decision is block and the reasons are joined by a blank line.
    assert.deepEqual(JSON.parse(result), { decision: "block", reason: "first\n\nsecond" });
}

function test_assert_buildHookOutput_returns_block_decision_for_a_UserPromptSubmit_event_with_reasons(): void {
    // Build the output for a UserPromptSubmit event with one reason.
    const result = buildHookOutput("UserPromptSubmit", ["no"], [], [], [], "none", undefined, false);
    // The decision is block.
    assert.deepEqual(JSON.parse(result), { decision: "block", reason: "no" });
}

function test_assert_buildHookOutput_returns_additionalContext_for_a_Stop_event_with_contexts(): void {
    // Build the output for a Stop event with two contexts.
    const result = buildHookOutput("Stop", [], [], ["one", "two"], [], "none", undefined, false);
    // The contexts are joined by a blank line inside hookSpecificOutput.
    assert.deepEqual(JSON.parse(result), { hookSpecificOutput: { hookEventName: "Stop", additionalContext: "one\n\ntwo" } });
}

function test_assert_buildHookOutput_moves_reasons_into_systemMessage_for_a_SessionStart_event(): void {
    // Build the output for a SessionStart event with one reason.
    const result = buildHookOutput("SessionStart", ["why"], [], [], [], "none", undefined, false);
    // The reason is reported as a system message and there is no block decision.
    assert.deepEqual(JSON.parse(result), { systemMessage: "why" });
}

function test_assert_buildHookOutput_returns_additionalContext_for_a_SessionStart_event(): void {
    // Build the output for a SessionStart event with one context.
    const result = buildHookOutput("SessionStart", [], [], ["hello"], [], "none", undefined, false);
    // The context is inside hookSpecificOutput.
    assert.deepEqual(JSON.parse(result), { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "hello" } });
}

function test_assert_buildHookOutput_joins_systemMessages_with_a_blank_line(): void {
    // Build the output for a SessionEnd event with two system messages.
    const result = buildHookOutput("SessionEnd", [], [], [], ["a", "b"], "none", undefined, false);
    // The messages are joined by a blank line.
    assert.deepEqual(JSON.parse(result), { systemMessage: "a\n\nb" });
}

function test_assert_buildHookOutput_denies_a_PreToolUse_event_with_reasons(): void {
    // Build the output for a PreToolUse event with one reason.
    const result = buildHookOutput("PreToolUse", ["bad"], [], [], [], "deny", undefined, false);
    // The permission decision is deny and carries the reason.
    assert.deepEqual(JSON.parse(result), { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "bad" } });
}

function test_assert_buildHookOutput_deny_wins_over_ask_for_a_PreToolUse_event(): void {
    // Build the output for a PreToolUse event with both a reason and an ask reason.
    const result = buildHookOutput("PreToolUse", ["bad"], ["maybe"], [], [], "deny", undefined, false);
    // The permission decision is deny.
    assert.equal(JSON.parse(result).hookSpecificOutput.permissionDecision, "deny");
}

function test_assert_buildHookOutput_asks_for_a_PreToolUse_event_with_ask_reasons(): void {
    // Build the output for a PreToolUse event with two ask reasons.
    const result = buildHookOutput("PreToolUse", [], ["x", "y"], [], [], "ask", undefined, false);
    // The permission decision is ask and the reasons are joined by a blank line.
    assert.deepEqual(JSON.parse(result), { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: "x\n\ny" } });
}

function test_assert_buildHookOutput_allows_a_PreToolUse_event_with_allow_rank(): void {
    // Build the output for a PreToolUse event with the allow rank.
    const result = buildHookOutput("PreToolUse", [], [], [], [], "allow", undefined, false);
    // The permission decision is allow with no reason.
    assert.deepEqual(JSON.parse(result), { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } });
}

function test_assert_buildHookOutput_allows_a_PreToolUse_event_with_updatedInput_and_none_rank(): void {
    // Build the output for a PreToolUse event with updated input and the none rank.
    const result = buildHookOutput("PreToolUse", [], [], [], [], "none", { command: "ls" }, false);
    // The permission decision is allow and the updated input is passed through.
    assert.deepEqual(JSON.parse(result), { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", updatedInput: { command: "ls" } } });
}

function test_assert_buildHookOutput_returns_empty_string_for_a_PreToolUse_event_with_none_rank_and_nothing_else(): void {
    // Build the output for a PreToolUse event with the none rank and nothing collected.
    const result = buildHookOutput("PreToolUse", [], [], [], [], "none", undefined, false);
    // The result is an empty string.
    assert.equal(result, "");
}

function test_assert_buildHookOutput_returns_context_without_a_decision_for_a_PreToolUse_event_with_none_rank(): void {
    // Build the output for a PreToolUse event with the none rank and one context.
    const result = buildHookOutput("PreToolUse", [], [], ["note"], [], "none", undefined, false);
    // The output has the context and no permission decision.
    assert.deepEqual(JSON.parse(result), { hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: "note" } });
}

function test_assert_buildHookOutput_sets_continue_false_and_stopReason_when_continueFalse_is_true(): void {
    // Build the output for a Stop event with one system message and continueFalse set.
    const result = buildHookOutput("Stop", [], [], [], ["halt"], "none", undefined, true);
    // The output has continue false and the stop reason equals the system message.
    assert.deepEqual(JSON.parse(result), { systemMessage: "halt", continue: false, stopReason: "halt" });
}

function test_assert_buildHookOutput_sets_continue_false_with_an_empty_stopReason_when_there_are_no_system_messages(): void {
    // Build the output for a Stop event with no system messages and continueFalse set.
    const result = buildHookOutput("Stop", [], [], [], [], "none", undefined, true);
    // The output has continue false and an empty stop reason.
    assert.deepEqual(JSON.parse(result), { continue: false, stopReason: "" });
}

function execute_nonPreToolUseTests(): void {
    test("test_buildHookOutput_returns_empty_string_when_nothing_was_collected", test_assert_buildHookOutput_returns_empty_string_when_nothing_was_collected);
    test("test_buildHookOutput_returns_block_decision_for_a_Stop_event_with_reasons", test_assert_buildHookOutput_returns_block_decision_for_a_Stop_event_with_reasons);
    test("test_buildHookOutput_returns_block_decision_for_a_UserPromptSubmit_event_with_reasons", test_assert_buildHookOutput_returns_block_decision_for_a_UserPromptSubmit_event_with_reasons);
    test("test_buildHookOutput_returns_additionalContext_for_a_Stop_event_with_contexts", test_assert_buildHookOutput_returns_additionalContext_for_a_Stop_event_with_contexts);
    test("test_buildHookOutput_moves_reasons_into_systemMessage_for_a_SessionStart_event", test_assert_buildHookOutput_moves_reasons_into_systemMessage_for_a_SessionStart_event);
    test("test_buildHookOutput_returns_additionalContext_for_a_SessionStart_event", test_assert_buildHookOutput_returns_additionalContext_for_a_SessionStart_event);
    test("test_buildHookOutput_joins_systemMessages_with_a_blank_line", test_assert_buildHookOutput_joins_systemMessages_with_a_blank_line);
}

function execute_preToolUseTests(): void {
    test("test_buildHookOutput_denies_a_PreToolUse_event_with_reasons", test_assert_buildHookOutput_denies_a_PreToolUse_event_with_reasons);
    test("test_buildHookOutput_deny_wins_over_ask_for_a_PreToolUse_event", test_assert_buildHookOutput_deny_wins_over_ask_for_a_PreToolUse_event);
    test("test_buildHookOutput_asks_for_a_PreToolUse_event_with_ask_reasons", test_assert_buildHookOutput_asks_for_a_PreToolUse_event_with_ask_reasons);
    test("test_buildHookOutput_allows_a_PreToolUse_event_with_allow_rank", test_assert_buildHookOutput_allows_a_PreToolUse_event_with_allow_rank);
    test("test_buildHookOutput_allows_a_PreToolUse_event_with_updatedInput_and_none_rank", test_assert_buildHookOutput_allows_a_PreToolUse_event_with_updatedInput_and_none_rank);
    test("test_buildHookOutput_returns_empty_string_for_a_PreToolUse_event_with_none_rank_and_nothing_else", test_assert_buildHookOutput_returns_empty_string_for_a_PreToolUse_event_with_none_rank_and_nothing_else);
    test("test_buildHookOutput_returns_context_without_a_decision_for_a_PreToolUse_event_with_none_rank", test_assert_buildHookOutput_returns_context_without_a_decision_for_a_PreToolUse_event_with_none_rank);
    test("test_buildHookOutput_sets_continue_false_and_stopReason_when_continueFalse_is_true", test_assert_buildHookOutput_sets_continue_false_and_stopReason_when_continueFalse_is_true);
    test("test_buildHookOutput_sets_continue_false_with_an_empty_stopReason_when_there_are_no_system_messages", test_assert_buildHookOutput_sets_continue_false_with_an_empty_stopReason_when_there_are_no_system_messages);
}

function main(): void {
    execute_nonPreToolUseTests();
    execute_preToolUseTests();
}

if (import.meta.main) {
    main();
}
