// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findEditedFilePaths } from "./debtTranscript.ts";
import { buildToolUse, buildUserPrompt } from "./debtTranscriptTestHelpers.ts";

test("findEditedFilePaths returns files edited after the last user prompt", () => {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/a.ts"), buildToolUse("Write", "/b.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files.sort(), ["/a.ts", "/b.ts"]);
});

test("findEditedFilePaths reports the last user prompt timestamp as the turn start", () => {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/a.ts"), buildUserPrompt("T2")].join("\n");
    assert.equal(findEditedFilePaths(transcript).turnStartTimestamp, "T2");
});

test("findEditedFilePaths leaves out edits made before the turn start", () => {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/old.ts"), buildUserPrompt("T2"), buildToolUse("Edit", "/new.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, ["/new.ts"]);
});

test("findEditedFilePaths does not treat a tool result as the turn start", () => {
    const toolResult = JSON.stringify({ type: "user", message: { content: [{ type: "tool_result" }] } });
    const transcript = [buildUserPrompt("T1"), buildToolUse("Edit", "/a.ts"), toolResult, buildToolUse("Edit", "/b.ts")].join("\n");
    const result = findEditedFilePaths(transcript);
    assert.deepEqual(result.files.sort(), ["/a.ts", "/b.ts"]);
    assert.equal(result.turnStartTimestamp, "T1");
});

test("findEditedFilePaths ignores tools that do not edit files", () => {
    const transcript = [buildUserPrompt("T1"), buildToolUse("Read", "/a.ts")].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, []);
});

test("findEditedFilePaths finds an Edit that only appears in an api-request-blob line", () => {
    const block = { type: "tool_use", name: "Edit", input: { file_path: "/blob.ts" } };
    const blobLine = JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
    const transcript = [buildUserPrompt("T1"), blobLine].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, ["/blob.ts"]);
});

test("findEditedFilePaths resolves a Bash write in an api-request-blob line against the last seen cwd", () => {
    const dir = mkdtempSync(`${tmpdir()}/debt-transcript-`);
    writeFileSync(join(dir, "a.ts"), "");
    const userLine = JSON.stringify({ type: "user", timestamp: "T1", cwd: dir, message: { content: "do it" } });
    const block = { type: "tool_use", name: "Bash", input: { command: "echo hi > a.ts" } };
    const blobBashLine = JSON.stringify({ type: "api-request-blob", hash: "h", sessionId: "s", message: { role: "assistant", content: [block] } });
    const transcript = [userLine, blobBashLine].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, [join(dir, "a.ts")]);
});
