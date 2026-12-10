#!/usr/bin/env bun
import { existsSync, readFileSync } from "node:fs";
import { getSessionStatePath, readSessionState, updateSessionState, type SessionState } from "../shared/sessionState.ts";
import { getSetting } from "../shared/settings.ts";
import { isPonytailUltraInTranscript, isPonytailUltraSkillCall, isPonytailUltraTypedPrompt, type SkillToolInput } from "./ponytailUltraDetection.ts";
// UserPromptSubmit and PostToolUse(Skill) hook: nudges the agent on every prompt until ponytail ultra is invoked.

type NudgeState = SessionState & { ponytailTranscriptOffset?: number };

interface NudgeHookInput {
    transcript_path: string;
    hook_event_name?: string;
    tool_name?: string;
    tool_input?: SkillToolInput;
    prompt?: string;
    settings?: Record<string, string>;
}

function markUltraInvoked(path: string): void {
    function setUltraInvoked(freshState: NudgeState): void {
        freshState.ponytailUltraInvoked = true;
    }
    updateSessionState<NudgeState>(path, setUltraInvoked);
}

function executePostToolUse(input: NudgeHookInput, path: string): void {
    const isUltraSkillRun = isPonytailUltraSkillCall(input.tool_name ?? "", input.tool_input);
    if (isUltraSkillRun)
        markUltraInvoked(path);
}

function scanNewTranscriptBytesForUltra(input: NudgeHookInput, state: NudgeState): boolean {
    const transcriptExists = existsSync(input.transcript_path);
    const transcriptBytes = transcriptExists ? readFileSync(input.transcript_path) : Buffer.alloc(0);
    const offset = state.ponytailTranscriptOffset ?? 0;
    const newBytes = transcriptBytes.subarray(offset);
    const lastNewline = newBytes.lastIndexOf(10);
    const completeBytes = newBytes.subarray(0, lastNewline + 1);
    state.ponytailTranscriptOffset = offset + completeBytes.length;
    return isPonytailUltraInTranscript(completeBytes.toString("utf8"));
}

function saveTranscriptScan(path: string, offset: number | undefined, isUltraInvoked: boolean): void {
    function setScanResult(freshState: NudgeState): void {
        freshState.ponytailTranscriptOffset = offset;
        if (isUltraInvoked)
            freshState.ponytailUltraInvoked = true;
    }
    updateSessionState<NudgeState>(path, setScanResult);
}

function printUltraNudge(): void {
    console.log(
        JSON.stringify({
            hookSpecificOutput: {
                hookEventName: "UserPromptSubmit",
                additionalContext: "Ponytail ultra has not been invoked yet this session. Invoke Skill(skill: \"ponytail:ponytail\", args: \"ultra\") before responding to the user's prompt.",
            },
        }),
    );
}

function executeUserPromptSubmit(input: NudgeHookInput, path: string, state: NudgeState): void {
    let isPonytailUltraInvoked = isPonytailUltraTypedPrompt(input.prompt ?? "");
    if (!isPonytailUltraInvoked)
        isPonytailUltraInvoked = scanNewTranscriptBytesForUltra(input, state);
    saveTranscriptScan(path, state.ponytailTranscriptOffset, isPonytailUltraInvoked);
    if (!isPonytailUltraInvoked)
        printUltraNudge();
}

function main(): void {
    const input: NudgeHookInput = JSON.parse(readFileSync(0, "utf8"));
    const path = getSessionStatePath(input.transcript_path, getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR"));
    const state: NudgeState = readSessionState(path);
    if (state.ponytailUltraInvoked)
        process.exit(0);
    const isPostToolUse = input.hook_event_name === "PostToolUse";
    if (isPostToolUse) {
        executePostToolUse(input, path);
        process.exit(0);
    }
    executeUserPromptSubmit(input, path, state);
}

if (import.meta.main) {
    main();
}
