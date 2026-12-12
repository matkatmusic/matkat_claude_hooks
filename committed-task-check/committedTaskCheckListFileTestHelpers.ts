// test-helpers
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { appendCommitToChat, createCommit, createCommitInChat, executeHook, getTaskListId, setUpFixture } from "./committedTaskCheckFixture.ts";

type Fixture = ReturnType<typeof setUpFixture>;

export function getCommitListPath(fixture: Fixture, sessionId: string = fixture.sessionId): string {
    return `${fixture.stateDir}/${sessionId}-committed-task-check.txt`;
}

export function readCommitList(fixture: Fixture, sessionId: string = fixture.sessionId): string {
    return readFileSync(getCommitListPath(fixture, sessionId), "utf8");
}

export function executeHookForTwoChats(fixture: Fixture) {
    const secondTranscriptPath = fixture.transcriptPath.replace("session-one", "session-two");
    writeFileSync(secondTranscriptPath, "");
    const firstHash = createCommitInChat(fixture, fixture.repo, "second.txt");
    const secondHash = createCommit(fixture.repo, "third.txt");
    appendCommitToChat(secondTranscriptPath, secondHash);
    executeHook(fixture);
    executeHook(fixture, { session_id: "session-two", transcript_path: secondTranscriptPath });
    return { firstHash, secondHash };
}

export function executeHookAllowingFailure(fixture: Fixture) {
    const payload = { cwd: fixture.repo, session_id: fixture.sessionId, transcript_path: fixture.transcriptPath, stop_hook_active: false, settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: fixture.stateDir } };
    const environment = { ...process.env, HOME: fixture.home, CLAUDE_CODE_TASK_LIST_ID: getTaskListId() };
    return spawnSync("bun", [`${import.meta.dirname}/committedTaskCheck.ts`], { input: JSON.stringify(payload), encoding: "utf8", env: environment });
}
