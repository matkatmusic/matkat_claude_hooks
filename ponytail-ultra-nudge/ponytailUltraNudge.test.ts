import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildTypedLine } from "./ponytailUltraNudgeTestLines.ts";
import { createSessionId, executeHook, getStateDir, readStateFile, removeStateDir } from "./ponytailUltraNudgeTestRun.ts";

function assertStateMarkingUltraInvokedExitsWithNoOutput() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("no-such-transcript");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(`${getStateDir()}/${sessionId}.json`, JSON.stringify({ ponytailUltraInvoked: true }));

    const output = executeHook(home, { transcript_path: transcriptPath });
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(output.toString(), "");
}

function assertTypedUltraCommandInTranscriptWritesStateKey() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-a");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(transcriptPath, `${buildTypedLine("/ponytail:ponytail", "ultra")}\n`);

    executeHook(home, { transcript_path: transcriptPath });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(state.ponytailUltraInvoked, true);
}

function assertTypedUltraPromptSetsFlagWithNoNudge() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-b");
    const transcriptPath = `${home}/${sessionId}.jsonl`;
    writeFileSync(transcriptPath, "");

    const output = executeHook(home, { hook_event_name: "UserPromptSubmit", transcript_path: transcriptPath, prompt: "/ponytail ultra" });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(output.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
}

function assertPostToolUseOfUltraSkillCallSetsFlagWithNoOutput() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-c");
    const transcriptPath = `${home}/${sessionId}.jsonl`;

    const output = executeHook(home, {
        hook_event_name: "PostToolUse",
        transcript_path: transcriptPath,
        tool_name: "Skill",
        tool_input: { skill: "ponytail:ponytail", args: "ultra" },
    });
    const state = readStateFile(sessionId);
    rmSync(`${getStateDir()}/${sessionId}.json`);
    assert.equal(output.toString(), "");
    assert.equal(state.ponytailUltraInvoked, true);
}

function assertPostToolUseOfNotUltraSkillCallDoesNotSetFlag() {
    const home = mkdtempSync(`${tmpdir()}/ponytail-nudge-`);
    const sessionId = createSessionId("session-d");
    const transcriptPath = `${home}/${sessionId}.jsonl`;

    const output = executeHook(home, {
        hook_event_name: "PostToolUse",
        transcript_path: transcriptPath,
        tool_name: "Skill",
        tool_input: { skill: "ponytail:ponytail", args: "not ultra" },
    });
    const stateFileExists = existsSync(`${getStateDir()}/${sessionId}.json`);
    rmSync(`${getStateDir()}/${sessionId}.json`, { force: true });
    assert.equal(output.toString(), "");
    assert.equal(stateFileExists, false);
}

test("state already marks ponytail ultra invoked: exits with no output, transcript is never read", assertStateMarkingUltraInvokedExitsWithNoOutput);
test("transcript shows the typed ultra command: writes the state key", assertTypedUltraCommandInTranscriptWritesStateKey);
test("typed ultra prompt sets the flag on that same prompt, with no nudge", assertTypedUltraPromptSetsFlagWithNoNudge);
test("PostToolUse of an ultra Skill call sets the flag, with no output", assertPostToolUseOfUltraSkillCallSetsFlagWithNoOutput);
test("PostToolUse of a Skill call with not-ultra args does not set the flag", assertPostToolUseOfNotUltraSkillCallDoesNotSetFlag);
test("the shared state folder is removed after the last test", removeStateDir);
