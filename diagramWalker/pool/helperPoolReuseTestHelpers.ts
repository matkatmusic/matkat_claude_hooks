// test-helpers The pool gives a new job to a chat whose context is small, and /exit to a chat whose context is large.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { getWalkerLogPath } from "../walkerLog.ts";
import { addHelper, addOpenJob, addOverseerPane, addQueuedWork, createPoolBed, executePool, readReceived, setContextPercent, setHighestHelperNumber, readPaneOption, setPaneOption, writeEndedRunFile, type PoolBed } from "./helperPoolTestHelpers.ts";
import { readJobs } from "./workFiles.ts";

function assertPool(bed: PoolBed, subcommand: string, ...extraArguments: string[]): string {
    const result = executePool(bed, subcommand, ...extraArguments);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function waitForExit(bed: PoolBed): void {
    for (let waited = 0; waited < 200; waited++) {
        if (readReceived(bed, 1).includes("/exit"))
            return;
        spawnSync("sleep", ["0.1"]);
    }
    assert.fail(`no /exit: ${readReceived(bed, 1)}`);
}

function assertNoExit(bed: PoolBed): void {
    spawnSync("sleep", ["2"]);
    assert.equal(readReceived(bed, 1), "");
}

// helper 1 did walk1, and that walk ended
function createReleasedBed(t: TestContext, contextPercent?: number): PoolBed {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    setHighestHelperNumber(bed, 1);
    addOpenJob(bed, "walk1", 1);
    writeEndedRunFile(bed, "walk1");
    if (contextPercent !== undefined)
        setContextPercent(bed, 1, contextPercent);
    return bed;
}

export function assertSmallChatGetsNoExit(t: TestContext): void {
    const bed = createReleasedBed(t, 14);
    assert.equal(assertPool(bed, "busy"), "none\n");
    assertNoExit(bed);
}

export function assertLargeChatGetsExit(t: TestContext): void {
    const bed = createReleasedBed(t, 15);
    assertPool(bed, "busy");
    waitForExit(bed);
}

export function assertChatWithNoValueGetsNoJobAndNoExit(t: TestContext): void {
    const bed = createReleasedBed(t);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assert.equal(assertPool(bed, "idle"), "none\n");
    assert.notEqual(executePool(bed, "start", "helperWorkLoop.mmd").status, 0);
    assertNoExit(bed);
}

export function assertBusyWaitsForValue(t: TestContext): void {
    const bed = createReleasedBed(t);
    assert.equal(assertPool(bed, "busy"), "");
    assertNoExit(bed);
    assert.equal(assertPool(bed, "busy"), "");
}

export function assertValueThatComesLaterGivesExit(t: TestContext): void {
    const bed = createReleasedBed(t);
    assertPool(bed, "busy");
    setContextPercent(bed, 1, 15);
    assertPool(bed, "busy");
    waitForExit(bed);
}

export function assertWaitDoesNotEndWithoutValue(t: TestContext): void {
    const bed = createReleasedBed(t);
    // a second place is free, and no job is open
    addHelper(bed, 2);
    const result = executePool(bed, "wait", "1");
    assert.match(result.stderr, /No job ended/);
}

// the pool saw the release secondsAgo, as @pool_exit_at of a dead close program does
function setReleasedSecondsAgo(bed: PoolBed, secondsAgo: number): void {
    setPaneOption(bed, 1, "@pool_released_at", String(Math.floor(Date.now() / 1000) - secondsAgo));
}

export function assertNoValueGivesExitAfterWaitLimit(t: TestContext): void {
    const bed = createReleasedBed(t);
    setReleasedSecondsAgo(bed, 301);
    assertPool(bed, "busy");
    waitForExit(bed);
    assert.match(readFileSync(getWalkerLogPath(bed.queuedRepo.repo), "utf8"), /"pool helper 1" sent no context value for 300 s\. The pool sends \/exit\./);
}

export function assertNoValueGivesNoExitBeforeWaitLimit(t: TestContext): void {
    const bed = createReleasedBed(t);
    assert.equal(assertPool(bed, "busy"), "");
    assert.notEqual(readPaneOption(bed, 1, "@pool_released_at"), "");
    setReleasedSecondsAgo(bed, 200);
    assert.equal(assertPool(bed, "busy"), "");
    assertNoExit(bed);
}

// helper 1 got a job, and sortDebt emptied jobs.json before its context value came
export function assertChatOfEmptiedJobsGetsNoJobThenExit(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    setHighestHelperNumber(bed, 1);
    assertPool(bed, "assert", "1");
    setPaneOption(bed, 1, "@pool_job_walk", "walk1");
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assert.equal(assertPool(bed, "idle"), "none\n");
    assert.equal(assertPool(bed, "busy"), "");
    assertNoExit(bed);
    setReleasedSecondsAgo(bed, 301);
    assertPool(bed, "busy");
    waitForExit(bed);
}

export function assertLateValueGivesNoJobAfterExit(t: TestContext): void {
    const bed = createReleasedBed(t, 3);
    setPaneOption(bed, 1, "@pool_exit_state", "sent");
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(readJobs(bed.queuedRepo.repo)[1].chatName, "pool helper 2");
    assertNoExit(bed);
}

export function assertWaitEndsWhenLastChatWithNoValueIsDone(t: TestContext): void {
    const bed = createReleasedBed(t);
    setReleasedSecondsAgo(bed, 298);
    assertPool(bed, "wait", "20");
    waitForExit(bed);
}

export function assertStartStoresWalkOnPane(t: TestContext): void {
    const bed = createReleasedBed(t, 5);
    setReleasedSecondsAgo(bed, 100);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(readPaneOption(bed, 1, "@pool_job_walk"), readJobs(bed.queuedRepo.repo)[1].walkName);
    assert.equal(readPaneOption(bed, 1, "@pool_released_at"), "");
}

export function assertUsedChatGetsJobFirst(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    addHelper(bed, 2);
    setHighestHelperNumber(bed, 2);
    addOpenJob(bed, "walk1", 2);
    writeEndedRunFile(bed, "walk1");
    setContextPercent(bed, 2, 5);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(readJobs(bed.queuedRepo.repo)[1].chatName, "pool helper 2");
}

export function assertUsedChatHoldsNoPlace(t: TestContext): void {
    const bed = createReleasedBed(t, 5);
    assert.equal(assertPool(bed, "idle"), "");
}

export function assertStartRemovesValue(t: TestContext): void {
    const bed = createReleasedBed(t, 5);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(readPaneOption(bed, 1, "@context_percent"), "");
}

// the close state is set before "busy" returns, so no wait is needed
export function assertReleasedChatGetsNoClose(t: TestContext): void {
    const bed = createReleasedBed(t, 15);
    assertPool(bed, "busy");
    assert.equal(readPaneOption(bed, 1, "@pool_exit_state"), "");
}

export function assertReleasedChatGetsNextJob(t: TestContext, contextPercent?: number): void {
    const bed = createReleasedBed(t, contextPercent);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(readJobs(bed.queuedRepo.repo)[1].chatName, "pool helper 1");
}

export function assertReleasedChatHoldsNoPlace(t: TestContext, contextPercent?: number): void {
    const bed = createReleasedBed(t, contextPercent);
    assert.equal(assertPool(bed, "idle"), "");
}

export function assertBusyDoesNotWaitForValue(t: TestContext): void {
    const bed = createReleasedBed(t);
    assert.equal(assertPool(bed, "busy"), "none\n");
}

export function assertWaitEndsWithoutValue(t: TestContext): void {
    const bed = createReleasedBed(t);
    assertPool(bed, "wait", "1");
}

export function assertUsedChatWithNoValueGetsJobFirst(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    addHelper(bed, 2);
    setHighestHelperNumber(bed, 2);
    addOpenJob(bed, "walk1", 2);
    writeEndedRunFile(bed, "walk1");
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(readJobs(bed.queuedRepo.repo)[1].chatName, "pool helper 2");
}

// helper 1 got a job, and sortDebt emptied jobs.json
export function assertChatOfEmptiedJobsGetsNextJob(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    setHighestHelperNumber(bed, 1);
    setPaneOption(bed, 1, "@pool_job_walk", "walk1");
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assertPool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(readJobs(bed.queuedRepo.repo)[0].chatName, "pool helper 1");
}

export function assertCloseNamesNewestWalk(t: TestContext): void {
    const bed = createReleasedBed(t, 15);
    addOpenJob(bed, "walk2", 1);
    writeEndedRunFile(bed, "walk2");
    assertPool(bed, "busy");
    waitForExit(bed);
    spawnSync("sleep", ["1"]);
    assert.match(readFileSync(getWalkerLogPath(bed.queuedRepo.repo), "utf8"), /walk2 exit to pool helper 1: \/exit/);
}
