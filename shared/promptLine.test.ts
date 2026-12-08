import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPromptLine } from "./promptLine.ts";

function assertStringPromptIsPrompt(): void {
    assert.equal(isPromptLine({ type: "user", message: { content: "hi" } }), true);
}

function assertArrayPromptIsPrompt(): void {
    assert.equal(isPromptLine({ type: "user", message: { content: [{ type: "text" }] } }), true);
}

function assertToolResultIsNotPrompt(): void {
    assert.equal(isPromptLine({ type: "user", message: { content: [{ type: "tool_result" }] } }), false);
}

function assertHookFeedbackIsNotPrompt(): void {
    assert.equal(isPromptLine({ type: "user", isMeta: true, message: { content: "Stop hook feedback" } }), false);
}

function assertAssistantIsNotPrompt(): void {
    assert.equal(isPromptLine({ type: "assistant", message: { content: "hi" } }), false);
}

function assertHumanOriginWins(): void {
    assert.equal(isPromptLine({ type: "user", origin: { kind: "human" }, message: { content: [{ type: "tool_result" }] } }), true);
}

function assertSubagentTaskNotificationIsNotPrompt(): void {
    assert.equal(isPromptLine({ type: "user", origin: { kind: "task-notification" }, message: { content: "<task-notification>done</task-notification>" } }), false);
}

test("string prompt", assertStringPromptIsPrompt);

test("array prompt", assertArrayPromptIsPrompt);

test("tool result", assertToolResultIsNotPrompt);

test("hook feedback", assertHookFeedbackIsNotPrompt);

test("assistant", assertAssistantIsNotPrompt);

test("human origin wins", assertHumanOriginWins);

test("subagent task notification is not a prompt", assertSubagentTaskNotificationIsNotPrompt);
