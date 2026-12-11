import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { readSavedBlockedEditPath, executeHook, writeTranscript } from "./blockParentEditsHelpers.ts";

// function test_writeTranscript_file_ends_with_an_assistant_line_that_holds_the_model(): void {
//     const path = writeTranscript("claude-sonnet-5");
//     const contents = readFileSync(path, "utf8");
//     const lines = contents.trim().split("\n");
//     assert.equal(JSON.parse(lines[lines.length - 1]).message.model, "claude-sonnet-5");
// }

// function test_readSavedBlockedEditPath_returns_the_path_from_the_deny_reason(): void {
//     assert.equal(readSavedBlockedEditPath("x Your blocked tool call is saved at /tmp/a.json (JSON"), "/tmp/a.json");
// }

function readHookOutputWithMissingTranscript(): string {
    return executeHook({ transcript_path: "/missing/transcript.jsonl", tool_name: "Edit", tool_input: {} });
}

function test_is_runHook_throwing_when_the_hook_crashes(): void {
    assert.throws(readHookOutputWithMissingTranscript, /ENOENT/);
}

function test_is_runHook_sonnet_parent_session_printing_nothing(): void {
    const transcript_path = writeTranscript("claude-sonnet-5");
    assert.equal(executeHook({ transcript_path, tool_name: "Edit", tool_input: {} }), "");
}

function main(): void {
//     test("writeTranscript: the file ends with an assistant line that holds the model", test_writeTranscript_file_ends_with_an_assistant_line_that_holds_the_model);
//     test("readSavedBlockedEditPath: returns the path from the deny reason", test_readSavedBlockedEditPath_returns_the_path_from_the_deny_reason);
    test("test_runHook_throws_when_the_hook_crashes",test_is_runHook_throwing_when_the_hook_crashes);
    test("runHook: a Sonnet parent session prints nothing", test_is_runHook_sonnet_parent_session_printing_nothing);
}

if (import.meta.main) {
    main();
}
