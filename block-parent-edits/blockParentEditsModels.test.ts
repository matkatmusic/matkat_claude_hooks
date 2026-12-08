#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, readFileSync, utimesSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { readSavedBlockedEditPath, executeHook, writeTranscript } from "./blockParentEditsHelpers.ts";

function assertBlockedToolInputIsSavedToFileNamedInDenyReason() {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const tool_input = { file_path: "/tmp/example.ts", old_string: "a", new_string: "b" };
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input });
    const parsed = JSON.parse(output);
    const denyReason = parsed.hookSpecificOutput.permissionDecisionReason;
    const savedPath = readSavedBlockedEditPath(denyReason);
    const savedContents = JSON.parse(readFileSync(savedPath, "utf8"));
    assert.deepEqual(savedContents, tool_input);
}

function assertModelAttachmentAfterLastAssistantEntryDecidesModel() {
    const dir = mkdtempSync(`${tmpdir()}/block-parent-edits-`);
    const transcript_path = `${dir}/transcript.jsonl`;
    const lines = [
        JSON.stringify({ type: "assistant", message: { model: "claude-sonnet-5-5" } }),
        JSON.stringify({ type: "attachment", attachment: { type: "model", identity: { modelId: "claude-opus-5-5" } } }),
    ];
    writeFileSync(transcript_path, `${lines.join("\n")}\n`);
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {} });
    assert.match(output, /"permissionDecision":"deny"/);
}

function assertWriteToIdleStateFolderIsAllowed() {
    const transcript_path = writeTranscript("claude-fable-5-1");
    const file_path = `${tmpdir()}/.idleState/x.json`;
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Write", tool_input: { file_path, content: "{}" } });
    assert.equal(output, "");
}

function assertOpus6EditIsDenied() {
    const transcript_path = writeTranscript("claude-opus-6-0");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {} });
    assert.match(output, /"permissionDecision":"deny"/);
}

function assertOpus12EditIsDenied() {
    const transcript_path = writeTranscript("claude-opus-12");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {} });
    assert.match(output, /"permissionDecision":"deny"/);
}

function assertFable6EditIsDenied() {
    const transcript_path = writeTranscript("claude-fable-6");
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {} });
    assert.match(output, /"permissionDecision":"deny"/);
}

function assertDatedOpus4EditIsAllowed() {
    const transcript_path = writeTranscript("claude-opus-4-1-20250805");
    const output = executeHook({ transcript_path, tool_name: "Edit", tool_input: {} });
    assert.equal(output, "");
}

function assertEditWithNoModelInTranscriptIsDenied() {
    const dir = mkdtempSync(`${tmpdir()}/block-parent-edits-`);
    const transcript_path = `${dir}/transcript.jsonl`;
    writeFileSync(transcript_path, `${JSON.stringify({ type: "user", message: { content: "hi" } })}\n`);
    const output = executeHook({ session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {} });
    assert.match(output, /"permissionDecision":"deny"/);
}

function assertBlockedEditDeletesSavedFilesOlderThanOneDay() {
    const savedDir = mkdtempSync(`${tmpdir()}/blocked-edits-cleanup-`);
    const oldFile = `${savedDir}/old-session-1.json`;
    const newFile = `${savedDir}/new-session-2.json`;
    writeFileSync(oldFile, "{}");
    writeFileSync(newFile, "{}");
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    utimesSync(oldFile, twoDaysAgo, twoDaysAgo);
    const transcript_path = writeTranscript("claude-fable-5-1");
    executeHook(
        { session_id: "test-session", transcript_path, tool_name: "Edit", tool_input: {}, settings: { CLAUDE_HOOKS_BLOCKED_EDITS_DIR: savedDir } },
    );
    assert.equal(existsSync(oldFile), false);
    assert.equal(existsSync(newFile), true);
}

function main() {
    test("main session on claude-fable-5-1, Edit tool: blocked tool_input is saved to a file named in the deny reason", assertBlockedToolInputIsSavedToFileNamedInDenyReason);
    test("main session: a model attachment after the last assistant entry decides the model", assertModelAttachmentAfterLastAssistantEntryDecidesModel);
    test("main session on claude-fable-5-1, Write to a .idleState folder: allowed", assertWriteToIdleStateFolderIsAllowed);
    test("main session on claude-opus-6-0, Edit tool: denied", assertOpus6EditIsDenied);
    test("main session on claude-opus-12, Edit tool: denied", assertOpus12EditIsDenied);
    test("main session on claude-fable-6, Edit tool: denied", assertFable6EditIsDenied);
    test("main session on a dated claude-opus-4 name, Edit tool: allowed", assertDatedOpus4EditIsAllowed);
    test("main session with no model in the transcript, Edit tool: denied", assertEditWithNoModelInTranscriptIsDenied);
    test("a blocked edit deletes saved files older than one day and keeps newer ones", assertBlockedEditDeletesSavedFilesOlderThanOneDay);
}

if (import.meta.main) {
    main();
}

// weak test (4): same as "main session on claude-opus-4-8, Edit tool: allowed" in block-parent-edits/blockParentEdits.test.ts

// weak test (4): same inputs and result as "runHook: a Sonnet parent session prints nothing" in blockParentEditsHelpers.test.ts
