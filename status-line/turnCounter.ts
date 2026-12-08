#!/usr/bin/env bun
// Counts turns per conversation into the session state file's sittings list.

import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { getSessionStatePath, updateSessionState } from "../shared/sessionState.ts";
import type { SessionState, Sitting } from "../shared/sessionState.ts";
import { getSetting } from "../shared/settings.ts";
import { removeStaleCountersUnderLock } from "./staleCounters.ts";
import { countTranscriptTokens } from "./transcriptTokens.ts";
import type { Tokens } from "./transcriptTokens.ts";

interface TurnCounterInput {
    hook_event_name?: string;
    session_id?: string;
    transcript_path?: string;
    stop_hook_active?: boolean;
    settings?: Record<string, string>;
}

function createSitting(now: number): Sitting {
    return { start: now, turns: 0, end: "", tokensIn: 0, tokensOut: 0 };
}

function getTokenFields(tokens?: Tokens): Partial<Sitting> {
    if (tokens)
        return { tokensIn: tokens.in, tokensOut: tokens.out };
    return {};
}

function replaceLastSitting(sittings: Sitting[], changes: Partial<Sitting>): Sitting[] {
    const earlier = sittings.slice(0, -1);
    const last = sittings[sittings.length - 1];
    return [...earlier, { ...last, ...changes }];
}

function countTurn(sittings: Sitting[], tokens?: Tokens): Sitting[] {
    const last = sittings[sittings.length - 1];
    return replaceLastSitting(sittings, { turns: last.turns + 1, ...getTokenFields(tokens) });
}

export function applyEvent(sittings: Sitting[], event: string, now: number, tokens?: Tokens): Sitting[] {
    if (event === "SessionStart")
        return [...sittings, createSitting(now)];
    if (sittings.length === 0)
        return sittings;
    if (event === "Stop")
        return countTurn(sittings, tokens);
    if (event === "StopFailure")
        return countTurn(sittings, tokens);
    if (event === "SessionEnd")
        return replaceLastSitting(sittings, { end: now, ...getTokenFields(tokens) });
    return sittings;
}

function readHookInput(): TurnCounterInput {
    try {
        return JSON.parse(readFileSync(0, "utf8"));
    }
    catch {
        process.exit(0);
    }
}

async function initSessionStart(path: string, now: number, keepDays: number, stateDir: string): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    await removeStaleCountersUnderLock(now, keepDays, stateDir);
}

async function countTokensForEvent(input: TurnCounterInput, scratchRoot: string): Promise<Tokens | undefined> {
    const isSessionStart = input.hook_event_name === "SessionStart";
    const isSessionEnd = input.hook_event_name === "SessionEnd";
    const skipsTokenCount = isSessionStart || isSessionEnd;
    if (skipsTokenCount)
        return undefined;
    return await countTranscriptTokens(input.transcript_path, scratchRoot);
}

function setSittingsFromEvent(eventName: string, now: number, tokens: Tokens | undefined, state: SessionState): void {
    const updated = applyEvent(state.sittings ?? [], eventName, now, tokens);
    if (updated.length > 0)
        state.sittings = updated;
}

async function updateSittingsForEvent(input: TurnCounterInput, sessionId: string, scratchRoot: string, keepDays: number): Promise<void> {
    const stateDir = getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR");
    const path = getSessionStatePath(sessionId, stateDir);
    const now = Math.floor(Date.now() / 1000);
    if (input.hook_event_name === "SessionStart")
        await initSessionStart(path, now, keepDays, stateDir);
    const tokens = await countTokensForEvent(input, scratchRoot);
    updateSessionState(path, setSittingsFromEvent.bind(null, input.hook_event_name ?? "", now, tokens));
}

async function main(): Promise<void> {
    const input = readHookInput();
    if (!input.session_id)
        process.exit(0);
    const scratchRoot = getSetting(input, "CLAUDE_HOOKS_STATUS_LINE_SCRATCH_ROOT");
    const keepDays = Number(getSetting(input, "CLAUDE_HOOKS_STATUS_LINE_KEEP_DAYS"));
    const isStopAfterStopHookBlock = input.hook_event_name === "Stop" && input.stop_hook_active === true;
    if (isStopAfterStopHookBlock)
        process.exit(0);
    await updateSittingsForEvent(input, input.session_id, scratchRoot, keepDays);
}

if (import.meta.main) {
    main();
}
