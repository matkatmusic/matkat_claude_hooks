// test-helpers A new helper chat for each job: the chat gets /exit when its job ends.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getWalkerLogPath } from "../walkerLog.ts";
import { addBusyHelper, addHelper, addOpenJob, addOverseerPane, addQueuedWork, createPoolBed, executePool, readReceived, setContextPercent,writeEndedRunFile, type PoolBed } from "./helperPoolTestHelpers.ts";
import { readJobs } from "./workFiles.ts";
import { launchFakeModThatCountsTakes, writeSessionRecord } from "./closeHelperChatTestHelpers.ts";

// "<exit state> <start command>" for each pane
function listPaneStates(bed: PoolBed): string[] {
    return spawnSync("tmux", ["list-panes", "-a", "-F", "#{@pool_exit_state} #{pane_start_command}"], { encoding: "utf8", env: bed.environment }).stdout.trim().split("\n");
}

function listHelperStates(bed: PoolBed): string[] {
    // return listPaneStates(bed).filter((line) => line.includes("pool helper"));
    const helperStates: string[] = [];
    for (const line of listPaneStates(bed)) {
        if (line.includes("pool helper"))
            helperStates.push(line);
    }
    return helperStates;
}

function waitFor(isDone: () => boolean, message: () => string): void {
    for (let waited = 0; waited < 200; waited++) {
        if (isDone())
            return;
        spawnSync("sleep", ["0.1"]);
    }
    assert.fail(message());
}

function formatPaneStates(bed: PoolBed): string {
    return listPaneStates(bed).join("\n");
}

function isHelperPaneGone(bed: PoolBed): boolean {
    return listHelperStates(bed).length === 0;
}

function isSentExitCount(bed: PoolBed, sentCount: number): boolean {
    let countedPanes = 0;
    for (const line of listHelperStates(bed)) {
        if (line.startsWith("sent "))
            countedPanes++;
    }
    return countedPanes === sentCount;
}

function waitForNoHelperPane(bed: PoolBed): void {
    // waitFor(() => listHelperStates(bed).length === 0, () => listPaneStates(bed).join("\n"));
    waitFor(isHelperPaneGone.bind(null, bed), formatPaneStates.bind(null, bed));
}

function waitForSentExits(bed: PoolBed, sentCount: number): void {
    // waitFor(() => listHelperStates(bed).filter((line) => line.startsWith("sent ")).length === sentCount, () => listPaneStates(bed).join("\n"));
    waitFor(isSentExitCount.bind(null, bed, sentCount), formatPaneStates.bind(null, bed));
}

function setIgnoreExit(bed: PoolBed): void {
    writeFileSync(join(bed.folder, "ignore-exit"), "");
}

function readWalkerLogText(bed: PoolBed): string {
    return readFileSync(getWalkerLogPath(bed.queuedRepo.repo), "utf8");
}

function assertPool(bed: PoolBed, subcommand: string, ...extraArguments: string[]): string {
    const result = executePool(bed, subcommand, ...extraArguments);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

export function assertLimitIsSavedWithoutPanes(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    assert.equal(assertPool(bed, "assert", "2"), "");
    assert.equal(readFileSync(join(bed.queuedRepo.repo, ".claude_hooks", "debtRatchet", "helper-limit"), "utf8"), "2");
}

export function assertNewChatStartsWhenNoChatIsFree(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    assertPool(bed, "assert", "1");
    addQueuedWork(bed, bed.queuedRepo.aPath);
    assert.equal(assertPool(bed, "idle"), "");
    assertPool(bed, "start", "helperWorkLoop.mmd");
    const [job] = readJobs(bed.queuedRepo.repo);
    assert.equal(job.chatName, "pool helper 1");
    assert.ok(readReceived(bed, 1).includes(`walkName=${job.walkName}`));
    assert.ok(readWalkerLogText(bed).includes("paste to pool helper 1: "));
}

export function assertNoChatOpensAboveLimit(t: TestContext): void {
    const bed = createPoolBed(t);
    addBusyHelper(bed, 1);
    // a chat with no job is the ready chat and holds no place
    addOpenJob(bed, "walk1", 1);
    assertPool(bed, "assert", "1");
    assert.equal(assertPool(bed, "idle"), "none\n");
}

export function assertReleasedJobChatGetsExitAndCloses(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    writeEndedRunFile(bed, "walk1");
    setContextPercent(bed, 1, 15);
    assertPool(bed, "busy");
    waitForNoHelperPane(bed);
    assert.ok(readReceived(bed, 1).includes("/exit"));
    assert.ok(readWalkerLogText(bed).includes("exit to pool helper 1: /exit"));
    assert.equal(assertPool(bed, "busy"), "none\n");
}

// a busy chat whose job ended; returns its pane
function addDoneBusyHelper(bed: PoolBed): string {
    addBusyHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    writeEndedRunFile(bed, "walk1");
    return spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8", env: bed.environment }).stdout.trim();
}

export function assertBusyChatWithModGetsExitOneTime(t: TestContext): void {
    const bed = createPoolBed(t);
    // the tmux server keeps this HOME for the close program
    bed.environment.HOME = bed.folder;
    const pane = addDoneBusyHelper(bed);
    setContextPercent(bed, 1, 15);
    const sessionId = `pool-mod-test-${process.pid}-${Date.now()}`;
    writeSessionRecord(`${bed.folder}/.claude/sessions`, "1.json", { name: "pool helper 1", tmux: `pool:@0.${pane}`, sessionId });
    const takes = launchFakeModThatCountsTakes(t, sessionId, `${bed.folder}/takes.txt`);
    assertPool(bed, "busy");
    assertPool(bed, "busy");
    waitForSentExits(bed, 1);
    spawnSync("sleep", ["2"]);
    assert.equal(readFileSync(takes, "utf8"), "/exit\n");
}

// a pane whose exit state is secondsAgo old, as a dead close program leaves it
function setOldExitState(bed: PoolBed, exitState: string, secondsAgo: number): void {
    const pane = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8", env: bed.environment }).stdout.trim();
    const exitAtSeconds = String(Math.floor(Date.now() / 1000) - secondsAgo);
    spawnSync("tmux", ["set-option", "-p", "-t", pane, "@pool_exit_state", exitState], { env: bed.environment });
    spawnSync("tmux", ["set-option", "-p", "-t", pane, "@pool_exit_at", exitAtSeconds], { env: bed.environment });
}

export function assertOldCloseStateHoldsNoPlace(t: TestContext, exitState: string): void {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    writeEndedRunFile(bed, "walk1");
    setOldExitState(bed, exitState, 301);
    assertPool(bed, "busy");
    assertPool(bed, "busy");
    assert.ok(listHelperStates(bed)[0].startsWith("sent "), formatPaneStates(bed));
    const logLines = readWalkerLogText(bed).split(`stayed "${exitState}" for 300 s`);
    assert.equal(logLines.length, 2);
}

export function assertNewCloseStateKeepsItsPlace(t: TestContext): void {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    writeEndedRunFile(bed, "walk1");
    setOldExitState(bed, "sending", 100);
    assertPool(bed, "busy");
    assert.ok(listHelperStates(bed)[0].startsWith("sending "), formatPaneStates(bed));
}

export function assertOpenJobChatGetsNoExit(t: TestContext): void {
    // a repair round keeps the job open, so the chat stays
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    assert.equal(assertPool(bed, "busy"), "");
    spawnSync("sleep", ["2"]);
    assert.equal(readReceived(bed, 1), "");
}

function launchTwoQueuedJobs(bed: PoolBed): void {
    addQueuedWork(bed, bed.queuedRepo.aPath);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assertPool(bed, "start", "helperWorkLoop.mmd");
}

function markAllJobsEnded(bed: PoolBed): void {
    for (const job of readJobs(bed.queuedRepo.repo))
        writeEndedRunFile(bed, job.walkName);
}

function listChatNamesOfNewJobs(bed: PoolBed): string[] {
    const chatNames: string[] = [];
    for (const job of readJobs(bed.queuedRepo.repo).slice(2))
        chatNames.push(job.chatName);
    return chatNames;
}

// chats 1 and 2 are too large to reuse, so they get /exit
function setTwoChatsLarge(bed: PoolBed): void {
    setContextPercent(bed, 1, 15);
    setContextPercent(bed, 2, 15);
}

export function assertStuckChatsHoldNoPlaceAndGetNoJob(t: TestContext): void {
    // two places, two chats that ignore /exit, and two jobs: the pool opens two new chats
    const bed = createPoolBed(t);
    setIgnoreExit(bed);
    addOverseerPane(bed);
    assertPool(bed, "assert", "2");
    launchTwoQueuedJobs(bed);
    markAllJobsEnded(bed);
    setTwoChatsLarge(bed);
    assertPool(bed, "busy");
    waitForSentExits(bed, 2);
    launchTwoQueuedJobs(bed);
    // const newJobs = readJobs(bed.queuedRepo.repo).slice(2);
    // assert.deepEqual(newJobs.map((job) => job.chatName), ["pool helper 3", "pool helper 4"]);
    assert.deepEqual(listChatNamesOfNewJobs(bed), ["pool helper 3", "pool helper 4"]);
    // the two places are full again, and the two stuck panes are still open
    assert.equal(assertPool(bed, "idle"), "none\n");
    // assert.equal(listHelperStates(bed).length, 4);
    // the fifth pane is the ready chat
    assert.equal(listHelperStates(bed).length, 5);
}

export function assertStuckChatIsLoggedAndStaysOpen(t: TestContext): void {
    const bed = createPoolBed(t);
    setIgnoreExit(bed);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    const pane = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8", env: bed.environment }).stdout.trim();
    const result = spawnSync("bun", [join(import.meta.dirname, "closeHelperChat.ts"), "send", bed.queuedRepo.repo, "walk1", pane, "pool helper 1", "2"], { encoding: "utf8", env: bed.environment });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /"pool helper 1" did not close in 2 s\..* open now: 1\./);
    assert.match(listHelperStates(bed).join("\n"), /^sent /);
    const closed = spawnSync("bun", [join(import.meta.dirname, "closeHelperPanes.ts"), "pool"], { encoding: "utf8", env: bed.environment });
    assert.match(closed.stdout, /left open: "pool helper 1"/);
    assert.equal(listHelperStates(bed).length, 1);
}

function findHelperPaneId(bed: PoolBed): string {
    const listing = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id} #{pane_start_command}"], { encoding: "utf8", env: bed.environment }).stdout;
    for (const line of listing.split("\n")) {
        if (line.includes("pool helper"))
            return line.split(" ")[0];
    }
    throw new Error(`No helper pane in: ${listing}`);
}

export function assertClosedChatIsNotReported(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    // const pane = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id} #{pane_start_command}"], { encoding: "utf8", env: bed.environment }).stdout.split("\n").find((line) => line.includes("pool helper"))!.split(" ")[0];
    const pane = findHelperPaneId(bed);
    const result = spawnSync("bun", [join(import.meta.dirname, "closeHelperChat.ts"), "send", bed.queuedRepo.repo, "walk1", pane, "pool helper 1", "5"], { encoding: "utf8", env: bed.environment });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "");
    assert.equal(listHelperStates(bed).length, 0);
}

export function assertUnreachedChatHoldsItsPlace(t: TestContext): void {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    const pane = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8", env: bed.environment }).stdout.trim();
    const result = spawnSync("bun", [join(import.meta.dirname, "closeHelperChat.ts"), "sendFailed", bed.queuedRepo.repo, "walk1", pane, "pool helper 1"], { encoding: "utf8", env: bed.environment });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\/exit did not reach "pool helper 1" in 3 tries/);
    // the chat holds the one place and gets no job
    // assert.equal(assertPool(bed, "idle"), "none\n");
    // with every place stuck, "idle" lets the walk go on to its end
    assert.equal(assertPool(bed, "idle"), "");
}

// one place, held by a chat that /exit did not reach
function createFullStuckBed(t: TestContext): PoolBed {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    assertPool(bed, "assert", "1");
    const pane = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id}"], { encoding: "utf8", env: bed.environment }).stdout.trim();
    spawnSync("tmux", ["set-option", "-p", "-t", pane, "@pool_exit_state", "sendFailed"], { env: bed.environment });
    return bed;
}

export function assertWaitEndsWhenAllPlacesAreStuckAndNoJobWaits(t: TestContext): void {
    const bed = createFullStuckBed(t);
    const result = executePool(bed, "wait", "30");
    assert.equal(result.status, 0, result.stderr);
    assert.ok(readWalkerLogText(bed).includes("/exit did not reach: pool helper 1"));
}

export function assertWaitFailsWhenAllPlacesAreStuckAndJobWaits(t: TestContext): void {
    const bed = createFullStuckBed(t);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    const result = executePool(bed, "wait", "30");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /A job waits and \/exit did not reach: pool helper 1/);
}

// the answers that lead the diagram from "idle" to "helper pool done"
export function assertPoolWalkCanEndWhenAllPlacesAreStuck(t: TestContext): void {
    const bed = createFullStuckBed(t);
    assert.equal(assertPool(bed, "idle"), "");
    assert.equal(assertPool(bed, "work"), "none\n");
    assert.equal(assertPool(bed, "busy"), "none\n");
}

export function assertStartNamesChatsWhenAllPlacesAreStuck(t: TestContext): void {
    const bed = createFullStuckBed(t);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    assert.equal(assertPool(bed, "idle"), "");
    const result = executePool(bed, "start", "helperWorkLoop.mmd");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /A job waits and \/exit did not reach: pool helper 1/);
}

export function assertReleaseRecordsReleasingChat(t: TestContext): void {
    // a swap at the context limit gives the job to a chat with a new number
    const bed = createPoolBed(t);
    addOpenJob(bed, "walk1", 1);
    const environment = { ...bed.environment, CLAUDE_TMUX_NAME: "pool helper", CLAUDE_TMUX_CHAT_NUMBER: "3" };
    const result = spawnSync("bun", [join(import.meta.dirname, "releaseWork.ts"), bed.queuedRepo.repo, "walk1", "[]", "[]", "none"], { encoding: "utf8", env: environment });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readJobs(bed.queuedRepo.repo)[0].chatName, "pool helper 3");
}
