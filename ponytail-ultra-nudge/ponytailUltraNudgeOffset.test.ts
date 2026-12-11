import { test } from "node:test";
import { strict as assert } from "node:assert";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildSkillLine } from "./ponytailUltraNudgeTestLines.ts";
import { assertFirstPromptStoresTranscriptOffsetOfOldLine, assertSecondPromptSkipsTheOldPartOfTheTranscript } from "./ponytailUltraNudgeOffsetTestHelpers.ts";
import { createSessionId, executeHook, getStateDir, readStateFile, removeStateDir } from "./ponytailUltraNudgeTestRun.ts";

test("no ultra yet: nudges on every prompt", () => {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-e");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(transcriptPath, "");

    const first = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "hello" });
    const second = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "again" });
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.notEqual(first.toString(), "");
    assert.notEqual(second.toString(), "");
});

test("second prompt reads only the new part of the transcript", () => {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-f");
    const transcriptPath = `${home}/${sessionId}.jsonl`;

    assertFirstPromptStoresTranscriptOffsetOfOldLine(home, sessionId, transcriptPath);
    assertSecondPromptSkipsTheOldPartOfTheTranscript(home, sessionId, transcriptPath);

    appendFileSync(transcriptPath, `${buildSkillLine("ponytail:ponytail", "ultra")}\n`);
    const lastOutput = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "three" });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(lastOutput.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
});

test("a half-written last line is read on the next prompt, not lost", () => {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-g");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    const fullLine = buildSkillLine("ponytail:ponytail", "ultra");
    writeFileSync(transcriptPath, fullLine.slice(0, 40));

    const first = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "one" });
    assert.notEqual(first.toString(), "");

    writeFileSync(transcriptPath, `${fullLine}\n`);
    const second = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "two" });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(second.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
});

test("the shared state folder is removed after the last offset test", () => {
    removeStateDir();
});
