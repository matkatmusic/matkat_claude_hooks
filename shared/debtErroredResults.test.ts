// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findEditedFilePaths } from "./debtTranscript.ts";

function buildUserPrompt(timestamp: string): string {
    return JSON.stringify({ type: "user", timestamp, message: { content: "do it" } });
}

function test_findEditedFilePathsLeavesOutEditsWhoseToolResultIsError(): void {
    const rejected = JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: "t1", name: "Write", input: { file_path: "/denied.ts" } }] } });
    const accepted = JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: "t2", name: "Write", input: { file_path: "/ok.ts" } }] } });
    const errorResult = JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1", is_error: true }] } });
    const okResult = JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t2" }] } });
    const transcript = [buildUserPrompt("T1"), rejected, errorResult, accepted, okResult].join("\n");
    assert.deepEqual(findEditedFilePaths(transcript).files, ["/ok.ts"]);
}
test("findEditedFilePaths leaves out edits whose tool result is an error", test_findEditedFilePathsLeavesOutEditsWhoseToolResultIsError);
