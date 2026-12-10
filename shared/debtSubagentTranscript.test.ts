#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findSubagentEditedFilePaths } from "./debtSubagentTranscript.ts";

function buildToolUseLine(name: string, filePath: string, timestamp = "2026-01-01T00:00:00Z"): string {
    const block = { type: "tool_use", name, input: { file_path: filePath } };
    return JSON.stringify({ type: "assistant", timestamp, message: { content: [block] } });
}

function assertErroredEditsAreLeftOut() {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    const rejected = JSON.stringify({ type: "assistant", timestamp: "2026-01-02T00:00:00Z", message: { content: [{ type: "tool_use", id: "t1", name: "Write", input: { file_path: "/denied.ts" } }] } });
    const errorResult = JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1", is_error: true }] } });
    writeFileSync(join(dir, "agent-1.jsonl"), [rejected, errorResult].join("\n"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), []);
}

function buildBlobToolUseLine(name: string, filePath: string): string {
    const block = { type: "tool_use", name, input: { file_path: filePath } };
    return JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
}

function assertBlobOnlyEditIsFound() {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    writeFileSync(join(dir, "agent-1.jsonl"), buildBlobToolUseLine("Write", "/blob.ts"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), ["/blob.ts"]);
}

function assertMissingFolderReturnsEmptyList() {
    assert.deepEqual(findSubagentEditedFilePaths(join(tmpdir(), "no-such-subagents-dir"), "T1"), []);
}

function assertFilesAtOrAfterTurnStartAreReturned() {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    const lines = [buildToolUseLine("Edit", "/old.ts", "2026-01-01T00:00:00Z"), buildToolUseLine("Write", "/new.ts", "2026-01-02T00:00:00Z")];
    writeFileSync(join(dir, "agent-1.jsonl"), lines.join("\n"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-02T00:00:00Z"), ["/new.ts"]);
}

function assertOnlyAgentJsonlFilesAreRead() {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    writeFileSync(join(dir, "agent-1.jsonl"), buildToolUseLine("Edit", "/yes.ts", "2026-01-02T00:00:00Z"));
    writeFileSync(join(dir, "notes.jsonl"), buildToolUseLine("Edit", "/no.ts", "2026-01-02T00:00:00Z"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), ["/yes.ts"]);
}

function buildBlobBashLine(command: string): string {
    const block = { type: "tool_use", name: "Bash", input: { command } };
    return JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
}

function assertBlobBashWriteResolvesAgainstLastSeenCwd() {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    writeFileSync(join(dir, "a.ts"), "");
    const userLine = JSON.stringify({ type: "user", timestamp: "2026-01-02T00:00:00Z", cwd: dir, message: { content: "do it" } });
    writeFileSync(join(dir, "agent-1.jsonl"), [userLine, buildBlobBashLine("echo hi > a.ts")].join("\n"));
    assert.deepEqual(findSubagentEditedFilePaths(dir, "2026-01-01T00:00:00Z"), [join(dir, "a.ts")]);
}

function main() {
    test("findSubagentEditedFilePaths leaves out edits whose tool result is an error", assertErroredEditsAreLeftOut);
    test("findSubagentEditedFilePaths finds an Edit that only appears in an api-request-blob line", assertBlobOnlyEditIsFound);
    test("findSubagentEditedFilePaths returns an empty list when the folder does not exist", assertMissingFolderReturnsEmptyList);
    test("findSubagentEditedFilePaths returns files edited at or after the turn start", assertFilesAtOrAfterTurnStartAreReturned);
    test("findSubagentEditedFilePaths reads only agent-*.jsonl files", assertOnlyAgentJsonlFilesAreRead);
    test("findSubagentEditedFilePaths resolves a Bash write in an api-request-blob line against the last seen cwd", assertBlobBashWriteResolvesAgainstLastSeenCwd);
}

if (import.meta.main) {
    main();
}
