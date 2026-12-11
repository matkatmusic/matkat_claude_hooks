import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { getLastAssistantText } from "./unlistedItems.ts";
import { findNeedsBuildingLines as needsBuildingLines } from "./needsBuildingLines.ts";

// function assertExtractsLastAssistantText(): void {
//     const transcript = [
//         JSON.stringify({ type: "user", message: { content: "hi" } }),
//         createAssistantLine("first reply"),
//         createAssistantLine("Still needs building: the merge script"),
//     ].join("\n");
//     assert.equal(getLastAssistantText(transcript), "Still needs building: the merge script");
// }
// test("extracts the last assistant text from a fake transcript", assertExtractsLastAssistantText);

test("reads last_assistant_message and does not need a transcript", () => {
    const hookSettings = { CLAUDE_HOOKS_UNLISTED_MIN_WORD_LENGTH: "5", CLAUDE_HOOKS_UNLISTED_MIN_SHARED_WORDS: "2", CLAUDE_HOOKS_TASKS_DIR: "/nonexistent-tasks-dir" };
    const hookInput = { last_assistant_message: "Still needs building: the merge script", session_id: "no-such-session" };
    const result = spawnSync("bun", [new URL("./unlistedItems.ts", import.meta.url).pathname], {
        input: JSON.stringify({ settings: hookSettings, ...hookInput }),
        encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.includes('"block"'));
});

test("allows a message with no needs-building phrases", () => {
    const transcript = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: "Done. Tests pass." }] } });
    assert.deepEqual(needsBuildingLines(getLastAssistantText(transcript)), []);
});
