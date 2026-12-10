// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findEditedFilePaths } from "./debtTranscript.ts";

function buildUserPrompt(timestamp: string): string {
    return JSON.stringify({ type: "user", timestamp, message: { content: "do it" } });
}

function buildToolResult(): string {
    return JSON.stringify({ type: "user", message: { content: [{ type: "tool_result" }] } });
}

function buildToolUse(name: string, filePath: string, timestamp = "2026-01-01T00:00:00Z"): string {
    const block = { type: "tool_use", name, input: { file_path: filePath } };
    return JSON.stringify({ type: "assistant", timestamp, message: { content: [block] } });
}

function test_findEditedFilePathsReturnsFilesEditedAfterLastUserPrompt(): void {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/a.ts"), buildToolUse("Write", "/b.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files.sort(), ["/a.ts", "/b.ts"]);
}
test("findEditedFilePaths returns files edited after the last user prompt", test_findEditedFilePathsReturnsFilesEditedAfterLastUserPrompt);

function test_findEditedFilePathsReportsLastUserPromptTimestampAsTurnStart(): void {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/a.ts"), buildUserPrompt("T2")].join("\n");
    assert.equal(findEditedFilePaths(transcript).turnStartTimestamp, "T2");
}
test("findEditedFilePaths reports the last user prompt timestamp as the turn start", test_findEditedFilePathsReportsLastUserPromptTimestampAsTurnStart);

function test_findEditedFilePathsLeavesOutEditsMadeBeforeTurnStart(): void {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/old.ts"), buildUserPrompt("T2"), buildToolUse("Edit", "/new.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, ["/new.ts"]);
}
test("findEditedFilePaths leaves out edits made before the turn start", test_findEditedFilePathsLeavesOutEditsMadeBeforeTurnStart);

function test_findEditedFilePathsDoesNotTreatToolResultAsTurnStart(): void {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/a.ts"), buildToolResult(), buildToolUse("Edit", "/b.ts")].join("\n");
    const result = findEditedFilePaths(transcript);
    assert.deepEqual(result.files.sort(), ["/a.ts", "/b.ts"]);
    assert.equal(result.turnStartTimestamp, "T1");
}
test("findEditedFilePaths does not treat a tool result as the turn start", test_findEditedFilePathsDoesNotTreatToolResultAsTurnStart);

function test_findEditedFilePathsIgnoresToolsThatDoNotEditFiles(): void {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Read", "/a.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, []);
}
test("findEditedFilePaths ignores tools that do not edit files", test_findEditedFilePathsIgnoresToolsThatDoNotEditFiles);

function buildBlobToolUse(name: string, filePath: string): string {
    const block = { type: "tool_use", name, input: { file_path: filePath } };
    return JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
}

function test_findEditedFilePathsFindsEditOnlyInApiRequestBlobLine(): void {
    const transcript = [buildUserPrompt("T1"), buildBlobToolUse("Edit", "/blob.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, ["/blob.ts"]);
}
test("findEditedFilePaths finds an Edit that only appears in an api-request-blob line", test_findEditedFilePathsFindsEditOnlyInApiRequestBlobLine);

function buildBlobBashLine(command: string): string {
    const block = { type: "tool_use", name: "Bash", input: { command } };
    return JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
}

function test_findEditedFilePathsResolvesBlobBashWriteAgainstLastSeenCwd(): void {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    writeFileSync(join(dir, "a.ts"), "");
    const userLine = JSON.stringify({ type: "user", timestamp: "T1", cwd: dir, message: { content: "do it" } });
    const transcript = [userLine, buildBlobBashLine("echo hi > a.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, [join(dir, "a.ts")]);
}
test("findEditedFilePaths resolves a Bash write in an api-request-blob line against the last seen cwd", test_findEditedFilePathsResolvesBlobBashWriteAgainstLastSeenCwd);
