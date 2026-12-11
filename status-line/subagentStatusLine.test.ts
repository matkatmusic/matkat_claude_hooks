import assert from "node:assert/strict";
import { test } from "node:test";
import { executeSubagentStatus, getRedEscape } from "./subagentStatusLineTestHelpers.ts";

test("subagent row: shows the short model name, effort, and the task", () => {
    const row = executeSubagentStatus("claude-opus-5-5", "high");
    assert.equal(row.id, "a1");
    assert.ok(row.content.includes("opus5.5:H"));
    assert.ok(row.content.includes("work"));
    assert.ok(!row.content.includes(getRedEscape()));
});

test("subagent row: an unknown model ID shows the error text in red", () => {
    const row = executeSubagentStatus("claude-nope-9", "high");
    assert.equal(row.id, "a1");
    assert.ok(row.content.includes("claude-nope-9"));
    assert.ok(row.content.includes(getRedEscape()));
});
