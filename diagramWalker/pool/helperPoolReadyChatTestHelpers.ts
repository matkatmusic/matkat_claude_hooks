// test-helpers The pool keeps one open chat with no job, so the next job does not wait for a chat start.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { addBusyHelper, addHelper, addOpenJob, addOverseerPane, addQueuedWork, createPoolBed, executePool, readReceived, setHighestHelperNumber,type PoolBed } from "./helperPoolTestHelpers.ts";
import { readJobs } from "./workFiles.ts";

function listHelperLines(bed: PoolBed): string[] {
    const listing = spawnSync("tmux", ["list-panes", "-a", "-F", "#{pane_id} #{pane_start_command}"], { encoding: "utf8", env: bed.environment }).stdout;
    const helperLines: string[] = [];
    for (const line of listing.split("\n")) {
        if (line.includes("pool helper"))
            helperLines.push(line);
    }
    return helperLines;
}

function assertPool(bed: PoolBed, subcommand: string, ...extraArguments: string[]): string {
    const result = executePool(bed, subcommand, ...extraArguments);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function executeStartJob(bed: PoolBed): string {
    return assertPool(bed, "start", "helperWorkLoop.mmd");
}

// an overseer pane, a limit and queued work; the pool opens each chat
function createStartBed(t: TestContext, helperLimit: number): PoolBed {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    assertPool(bed, "assert", String(helperLimit));
    addQueuedWork(bed, bed.queuedRepo.aPath);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    return bed;
}

export function assertStartOpensOneReadyChat(t: TestContext): void {
    const bed = createStartBed(t, 1);
    executeStartJob(bed);
    const [job] = readJobs(bed.queuedRepo.repo);
    assert.equal(job.chatName, "pool helper 1");
    assert.equal(listHelperLines(bed).length, 2);
    assert.ok(readReceived(bed, 1).includes(`walkName=${job.walkName}`));
    assert.equal(readReceived(bed, 2), "");
}

export function assertNextJobGoesToReadyChat(t: TestContext): void {
    const bed = createStartBed(t, 2);
    executeStartJob(bed);
    executeStartJob(bed);
    const [, secondJob] = readJobs(bed.queuedRepo.repo);
    assert.equal(secondJob.chatName, "pool helper 2");
    assert.ok(readReceived(bed, 2).includes(`walkName=${secondJob.walkName}`));
    assert.equal(listHelperLines(bed).length, 3);
}

export function assertNoSecondReadyChat(t: TestContext): void {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addHelper(bed, 2);
    addOverseerPane(bed);
    setHighestHelperNumber(bed, 2);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    executeStartJob(bed);
    assert.equal(listHelperLines(bed).length, 2);
}

// the ready chat is not free, so the job opens a chat, and no second ready chat opens
export function assertNoSecondReadyChatBesideUnfreeOne(t: TestContext, addUnfreeHelper: (bed: PoolBed, helperNumber: number) => void): void {
    const bed = createPoolBed(t);
    addUnfreeHelper(bed, 1);
    addOverseerPane(bed);
    setHighestHelperNumber(bed, 1);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    executeStartJob(bed);
    assert.equal(listHelperLines(bed).length, 2);
}

export function assertReadyChatHoldsNoPlace(t: TestContext): void {
    const bed = createPoolBed(t);
    addBusyHelper(bed, 1);
    assertPool(bed, "assert", "1");
    assert.equal(assertPool(bed, "idle"), "");
}

export function assertIdleAtLimitWithReadyChat(t: TestContext): void {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addHelper(bed, 2);
    addOpenJob(bed, "walk1", 1);
    assertPool(bed, "assert", "1");
    assert.equal(assertPool(bed, "idle"), "none\n");
}

export function assertStartNamesStuckChatsWithReadyChat(t: TestContext): void {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    const [stuckLine] = listHelperLines(bed);
    spawnSync("tmux", ["set-option", "-p", "-t", stuckLine.split(" ")[0], "@pool_exit_state", "sendFailed"], { env: bed.environment });
    addHelper(bed, 2);
    assertPool(bed, "assert", "1");
    addQueuedWork(bed, bed.queuedRepo.aPath);
    const result = executePool(bed, "start", "helperWorkLoop.mmd");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /A job waits and \/exit did not reach: pool helper 1/);
}

export function assertCloseHelperPanesClosesReadyChat(t: TestContext): void {
    const bed = createStartBed(t, 1);
    executeStartJob(bed);
    assert.equal(listHelperLines(bed).length, 2);
    const closed = spawnSync(process.execPath, [join(import.meta.dirname, "closeHelperPanes.ts"), "pool"], { encoding: "utf8", env: bed.environment });
    assert.equal(closed.status, 0, closed.stderr);
    assert.deepEqual(listHelperLines(bed), []);
}

// the second chat closes at its start
export function assertReadyChatThatFailsToOpen(t: TestContext): void {
    const bed = createStartBed(t, 1);
    writeFileSync(join(bed.folder, ".zshrc"), `claude() { [[ $CLAUDE_TMUX_CHAT_NUMBER == 2 ]] && exit 1; node ${bed.folder}/fakeHelper.cjs ${bed.folder}/received-$CLAUDE_TMUX_CHAT_NUMBER.txt "$@" }\n`);
    const result = executePool(bed, "start", "helperWorkLoop.mmd");
    const [job] = readJobs(bed.queuedRepo.repo);
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, `${job.walkName} pool helper 1\n`);
    assert.ok(readReceived(bed, 1).includes(`walkName=${job.walkName}`));
}
