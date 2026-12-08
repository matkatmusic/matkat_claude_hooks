import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { getLastAssistantText, isListed } from "./unlistedItems.ts";
import { findNeedsBuildingLines as needsBuildingLines } from "./needsBuildingLines.ts";

function getMinWordLength(): number {
    return 5;
}

function getMinSharedWords(): number {
    return 2;
}

function createAssistantLine(text: string): string {
    return JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text }] } });
}

function assertExtractsLastAssistantText(): void {
    const transcript = [
        JSON.stringify({ type: "user", message: { content: "hi" } }),
        createAssistantLine("first reply"),
        createAssistantLine("Still needs building: the merge script"),
    ].join("\n");
    assert.equal(getLastAssistantText(transcript), "Still needs building: the merge script");
}
test("extracts the last assistant text from a fake transcript", assertExtractsLastAssistantText);

function assertBlocksWhenNoTaskSubjectOverlaps(): void {
    const transcript = createAssistantLine("Still needs building: the merge script");
    const lines = needsBuildingLines(getLastAssistantText(transcript));
    assert.equal(lines.length, 1);
    assert.equal(isListed(lines[0], ["Fix the login page"], getMinWordLength(), getMinSharedWords()), false);
}
test("blocks when no task subject overlaps", assertBlocksWhenNoTaskSubjectOverlaps);

function assertAllowsWhenTaskSubjectSharesTwoLongWords(): void {
    const transcript = createAssistantLine("Still needs building: the merge script");
    const lines = needsBuildingLines(getLastAssistantText(transcript));
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), true);
}
test("allows when a task subject shares two long words", assertAllowsWhenTaskSubjectSharesTwoLongWords);

function assertAllowsRewordedTaskWithSameWordStems(): void {
    const lines = needsBuildingLines("Still needs building: merging scripts");
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), true);
}
test("allows a reworded task that has the same word stems", assertAllowsRewordedTaskWithSameWordStems);

function assertBlocksWhenUnrelatedTaskSharesTwoWordsButMostOfLineIsMissing(): void {
    const lines = needsBuildingLines("Still needs building: the merge script runner with retry logging and metrics");
    assert.equal(isListed(lines[0], ["Write the merge script"], getMinWordLength(), getMinSharedWords()), false);
}
test("blocks when an unrelated task shares two words but most of the line is missing", assertBlocksWhenUnrelatedTaskSharesTwoWordsButMostOfLineIsMissing);

function getHookSettings(): Record<string, string> {
    return {
        CLAUDE_HOOKS_UNLISTED_MIN_WORD_LENGTH: "5",
        CLAUDE_HOOKS_UNLISTED_MIN_SHARED_WORDS: "2",
        CLAUDE_HOOKS_TASKS_DIR: "/nonexistent-tasks-dir",
    };
}

function executeHook(input: object): string {
    const result = spawnSync("bun", [new URL("./unlistedItems.ts", import.meta.url).pathname], {
        input: JSON.stringify({ settings: getHookSettings(), ...input }),
        encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function assertReadsLastAssistantMessageWithoutTranscript(): void {
    const output = executeHook({
        last_assistant_message: "Still needs building: the merge script",
        session_id: "no-such-session",
    });
    assert.ok(output.includes('"block"'));
}
test("reads last_assistant_message and does not need a transcript", assertReadsLastAssistantMessageWithoutTranscript);

function assertAllowsMessageWithNoNeedsBuildingPhrases(): void {
    const transcript = createAssistantLine("Done. Tests pass.");
    assert.deepEqual(needsBuildingLines(getLastAssistantText(transcript)), []);
}
test("allows a message with no needs-building phrases", assertAllowsMessageWithNoNeedsBuildingPhrases);
