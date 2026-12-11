// test-helpers
import { readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

export function getScratchRoot(): string {
    return "/private/tmp";
}

export function createSessionId(): string {
    const randomNumber = Math.random();
    const randomText = randomNumber.toString(36);
    const randomSuffix = randomText.slice(2);
    return `sess-${Date.now()}-${randomSuffix}`;
}

export function createTranscriptLine(id: string, inTok: number, outTok: number): string {
    return JSON.stringify({ message: { id, usage: { input_tokens: inTok, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: outTok } } });
}

export function executeHookEvent(sessionId: string, stateDir: string, transcriptPath: string | undefined, input: object) {
    const settings = { CLAUDE_HOOKS_SESSION_STATE_DIR: stateDir, CLAUDE_HOOKS_STATUS_LINE_SCRATCH_ROOT: getScratchRoot(), CLAUDE_HOOKS_STATUS_LINE_KEEP_DAYS: "14" };
    return spawnSync("bun", [`${import.meta.dirname}/turnCounter.ts`], {
        input: JSON.stringify({ session_id: sessionId, transcript_path: transcriptPath, settings, ...input }),
        encoding: "utf8",
    });
}

export function readStateAndRemoveStateDir(stateDir: string, sessionId: string) {
    const state = JSON.parse(readFileSync(`${stateDir}/${sessionId}.json`, "utf8"));
    rmSync(stateDir, { recursive: true, force: true });
    return state;
}
