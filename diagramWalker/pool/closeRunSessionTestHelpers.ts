// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { executeWithPrivateTmuxServer, isPrivateTmuxSessionOpen, launchPrivateTmuxSession, type PrivateTmuxServer } from "../../skills/clear-debt-ratchet/debtTmuxTestHelpers.ts";
import { createGitFolder } from "../walkDiagramTestHelpers.ts";
import { getWalkerLogPath } from "../walkerLog.ts";

export interface CloseBed {
    server: PrivateTmuxServer;
    repo: string;
    logPath: string;
}

export function executeWithCloseBed(sessionName: string, body: (bed: CloseBed) => void): Promise<void> {
    async function executeBodyOnServer(server: PrivateTmuxServer): Promise<void> {
        const repo = createGitFolder();
        const logPath = getWalkerLogPath(repo);
        mkdirSync(dirname(logPath), { recursive: true });
        appendFileSync(logPath, "");
        launchPrivateTmuxSession(server, sessionName);
        body({ server, repo, logPath });
    }
    return executeWithPrivateTmuxServer(executeBodyOnServer);
}

export function markPrivateSession(bed: CloseBed, sessionName: string): void {
    const marked = spawnSync("tmux", ["-S", bed.server.socketPath, "set-option", "-t", `=${sessionName}:`, "@debt_run", "1"], { encoding: "utf8" });
    assert.equal(marked.status, 0, marked.stderr);
}

export function openHelperPaneStandIn(bed: CloseBed, sessionName: string): void {
    const command = `: --name '${sessionName} helper 1'; sleep 600`;
    const opened = spawnSync("tmux", ["-S", bed.server.socketPath, "new-window", "-d", "-t", `=${sessionName}:`, command], { encoding: "utf8" });
    assert.equal(opened.status, 0, opened.stderr);
}

// With the TMUX variable, each tmux call of the program reaches the private server only.
export function executeCloseRunSession(bed: CloseBed, programArguments: string[]): void {
    const environment = { ...process.env, TMUX: `${bed.server.socketPath},0,0` };
    const programPath = join(import.meta.dirname, "closeRunSession.ts");
    const run = spawnSync("bun", [programPath, ...programArguments], { encoding: "utf8", env: environment });
    assert.equal(run.status, 0, run.stderr);
    appendFileSync(bed.logPath, run.stdout);
}

export function appendEndLine(bed: CloseBed, sessionName: string): void {
    appendFileSync(bed.logPath, `2026-01-01T00:00:00.000Z ${sessionName} end: complete\n`);
}

export function isSessionClosedInTime(bed: CloseBed, sessionName: string): boolean {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
        if (!isPrivateTmuxSessionOpen(bed.server, sessionName))
            return true;
        Bun.sleepSync(100);
    }
    return false;
}

export function readLog(bed: CloseBed): string {
    return readFileSync(bed.logPath, "utf8");
}

export function assertMarkedSessionCloses(bed: CloseBed): void {
    // Step 1: the run block starts the waiter in the marked session. The session stays open.
    markPrivateSession(bed, "run");
    executeCloseRunSession(bed, [bed.repo, "run"]);
    assert.ok(isPrivateTmuxSessionOpen(bed.server, "run"));
    // Step 2: the walker writes the end line, and the waiter closes the session.
    appendEndLine(bed, "run");
    assert.ok(isSessionClosedInTime(bed, "run"), readLog(bed));
    assert.ok(readLog(bed).includes("closing session run"), readLog(bed));
}

export function assertUnmarkedSessionStays(bed: CloseBed): void {
    executeCloseRunSession(bed, [bed.repo, "run"]);
    assert.ok(isPrivateTmuxSessionOpen(bed.server, "run"));
    assert.ok(readLog(bed).includes("session kept: run has no @debt_run mark"), readLog(bed));
}

export function assertSessionWithHelperPaneStays(bed: CloseBed): void {
    openHelperPaneStandIn(bed, "run");
    appendEndLine(bed, "run");
    executeCloseRunSession(bed, ["wait", bed.repo, "run", "0", "1"]);
    assert.ok(isPrivateTmuxSessionOpen(bed.server, "run"));
    assert.ok(readLog(bed).includes("session kept: a helper pane is left"), readLog(bed));
}

export function assertSessionWithNoEndLineStays(bed: CloseBed): void {
    executeCloseRunSession(bed, ["wait", bed.repo, "run", "0", "1"]);
    assert.ok(isPrivateTmuxSessionOpen(bed.server, "run"));
    assert.ok(readLog(bed).includes("session kept: no end line"), readLog(bed));
}

export function assertOldEndLineIsIgnored(bed: CloseBed): void {
    appendEndLine(bed, "run");
    const offset = Buffer.byteLength(readLog(bed));
    executeCloseRunSession(bed, ["wait", bed.repo, "run", String(offset), "1"]);
    assert.ok(isPrivateTmuxSessionOpen(bed.server, "run"));
    assert.ok(readLog(bed).includes("session kept: no end line"), readLog(bed));
}

export function assertSimilarNameStays(bed: CloseBed): void {
    launchPrivateTmuxSession(bed.server, "run-2");
    appendEndLine(bed, "run");
    executeCloseRunSession(bed, ["wait", bed.repo, "run", "0", "5"]);
    assert.ok(!isPrivateTmuxSessionOpen(bed.server, "run"));
    assert.ok(isPrivateTmuxSessionOpen(bed.server, "run-2"));
}
