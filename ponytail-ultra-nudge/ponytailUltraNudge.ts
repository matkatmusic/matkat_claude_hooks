#!/usr/bin/env bun
import { existsSync, readFileSync } from "node:fs";
import { getSessionStatePath, readSessionState, updateSessionState, type SessionState } from "../shared/sessionState.ts";
import { getSetting } from "../shared/settings.ts";
// UserPromptSubmit and PostToolUse(Skill) hook: nudges the agent on every prompt until ponytail ultra is invoked.

function getSkillNames(): string[] {
    return ["ponytail:ponytail", "ponytail"];
}

function getCommandNames(): string[] {
    return ["/ponytail:ponytail", "/ponytail"];
}

type NudgeState = SessionState & { ponytailTranscriptOffset?: number };

interface SkillToolInput { skill?: string; args?: unknown }

interface NudgeHookInput {
    transcript_path: string;
    hook_event_name?: string;
    tool_name?: string;
    tool_input?: SkillToolInput;
    prompt?: string;
    settings?: Record<string, string>;
}

function isUltraArgs(args: unknown): boolean {
    if (typeof args !== "string")
        return false;
    return args.trim().toLowerCase() === "ultra";
}

export function isPonytailUltraSkillCall(toolName: string, toolInput: SkillToolInput | undefined): boolean {
    if (toolName !== "Skill")
        return false;
    const isPonytailSkill = getSkillNames().includes(toolInput?.skill ?? "");
    if (!isPonytailSkill)
        return false;
    return isUltraArgs(toolInput?.args);
}

export function isPonytailUltraTypedPrompt(prompt: string): boolean {
    const trimmedPrompt = prompt.trim();
    const firstSpace = trimmedPrompt.search(/\s/);
    const hasArgs = firstSpace !== -1;
    if (!hasArgs)
        return false;
    const commandName = trimmedPrompt.slice(0, firstSpace);
    const isPonytailCommand = getCommandNames().includes(commandName);
    if (!isPonytailCommand)
        return false;
    return isUltraArgs(trimmedPrompt.slice(firstSpace));
}

function isUltraTypedCommandLine(line: string): boolean {
    for (const commandName of getCommandNames()) {
        const isTypedPonytailCommand = line.includes(`<command-name>${commandName}</command-name>`);
        if (!isTypedPonytailCommand)
            continue;
        const argsMatch = line.match(/<command-args>([^<]*)<\/command-args>/);
        const hasArgs = argsMatch !== null;
        if (!hasArgs)
            continue;
        const isUltraCommand = isUltraArgs(argsMatch[1]);
        if (isUltraCommand)
            return true;
    }
    return false;
}

function isUltraSkillCallLine(line: string): boolean {
    const mightBeSkillCall = line.includes('"name":"Skill"');
    if (!mightBeSkillCall)
        return false;
    const entry = JSON.parse(line);
    const blocks = Array.isArray(entry.message?.content) ? entry.message.content : [];
    for (const block of blocks) {
        const isToolUse = block.type === "tool_use";
        if (!isToolUse)
            continue;
        const isUltraSkillCall = isPonytailUltraSkillCall(block.name, block.input);
        if (isUltraSkillCall)
            return true;
    }
    return false;
}

export function isPonytailUltraInTranscript(transcript: string): boolean {
    for (const line of transcript.split("\n")) {
        if (!line)
            continue;
        const isUltraTypedCommand = isUltraTypedCommandLine(line);
        if (isUltraTypedCommand)
            return true;
        const isUltraSkillCall = isUltraSkillCallLine(line);
        if (isUltraSkillCall)
            return true;
    }
    return false;
}

function markUltraInvoked(path: string): void {
    function setUltraInvoked(freshState: NudgeState): void {
        freshState.ponytailUltraInvoked = true;
    }
    updateSessionState<NudgeState>(path, setUltraInvoked);
}

function handlePostToolUse(input: NudgeHookInput, path: string): void {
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

function handleUserPromptSubmit(input: NudgeHookInput, path: string, state: NudgeState): void {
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
        handlePostToolUse(input, path);
        process.exit(0);
    }
    handleUserPromptSubmit(input, path, state);
}

if (import.meta.main) {
    main();
}
