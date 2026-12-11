#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findSubagentEditedFilePaths } from "./debtSubagentTranscript.ts";
import { buildToolUseLine } from "./debtSubagentTranscriptTestHelpers.ts";

test("findSubagentEditedFilePaths leaves out edits whose tool result is an error", () => {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    const rejected = JSON.stringify({ type: "assistant", timestamp: "2026-01-02T00:00:00Z", message: { content: [{ type: "tool_use", id: "t1", name: "Write", input: { file_path: "/denied.ts" } }] } });
    const errorResult = JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1", is_error: true }] } });
    writeFileSync(join(dir, "agent-1.jsonl"), [rejected, errorResult].join("\n"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), []);
});

test("findSubagentEditedFilePaths finds an Edit that only appears in an api-request-blob line", () => {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    const block = { type: "tool_use", name: "Write", input: { file_path: "/blob.ts" } };
    const blobLine = JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
    writeFileSync(join(dir, "agent-1.jsonl"), blobLine);
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), ["/blob.ts"]);
});

test("findSubagentEditedFilePaths returns an empty list when the folder does not exist", () => {
    assert.deepEqual(findSubagentEditedFilePaths(join(tmpdir(), "no-such-subagents-dir"), "T1"), []);
});

test("findSubagentEditedFilePaths returns files edited at or after the turn start", () => {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    const lines = [buildToolUseLine("Edit", "/old.ts", "2026-01-01T00:00:00Z"), buildToolUseLine("Write", "/new.ts", "2026-01-02T00:00:00Z")];
    writeFileSync(join(dir, "agent-1.jsonl"), lines.join("\n"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-02T00:00:00Z"), ["/new.ts"]);
});

test("findSubagentEditedFilePaths reads only agent-*.jsonl files", () => {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    writeFileSync(join(dir, "agent-1.jsonl"), buildToolUseLine("Edit", "/yes.ts", "2026-01-02T00:00:00Z"));
    writeFileSync(join(dir, "notes.jsonl"), buildToolUseLine("Edit", "/no.ts", "2026-01-02T00:00:00Z"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), ["/yes.ts"]);
});

test("findSubagentEditedFilePaths resolves a Bash write in an api-request-blob line against the last seen cwd", () => {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    writeFileSync(join(dir, "a.ts"), "");
    const userLine = JSON.stringify({ type: "user", timestamp: "2026-01-02T00:00:00Z", cwd: dir, message: { content: "do it" } });
    const block = { type: "tool_use", name: "Bash", input: { command: "echo hi > a.ts" } };
    const blobBashLine = JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
    writeFileSync(join(dir, "agent-1.jsonl"), [userLine, blobBashLine].join("\n"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), [join(dir, "a.ts")]);
});
