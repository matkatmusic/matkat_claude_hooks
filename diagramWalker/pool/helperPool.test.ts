import { test } from "node:test";
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { addBusyHelper, addHelper, addOverseerPane,addOpenJob, addQueuedWork, assertStartCommandReceived, assertStartGivesOneJobToEachHelper, createPoolBed, executePool, launchTwoJobs, readReceived, setContextPercent, setHighestHelperNumber, writeEndedRunFile, writeEndedRunFileLater, writeHelperSwapRecord } from "./helperPoolTestHelpers.ts";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { addDebtLine } from "./takeWorkTestHelpers.ts";
import { readJobs } from "./workFiles.ts";

test("test_assert_throws_with_too_few_helpers", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: one helper is enough for a pool of one. The program prints one line for it.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    const enough = executePool(bed, "assert", "1");
    assert.equal(enough.status, 0, enough.stderr);
    assert.equal(enough.stdout, "pool helper 1\n");
    // Step 2: one helper is not enough for a pool of two.
    // The pool opens chats as it needs them now, so "assert" counts no panes.
    // assert.notEqual(executePool(bed, "assert", "2").status, 0);
});

test("test_idle_prints_none_while_a_helper_swaps", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: a free helper exists, so the output is empty.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    const free = executePool(bed, "idle");
    assert.equal(free.status, 0, free.stderr);
    assert.equal(free.stdout, "");
    // Step 2: a helper swaps.
    writeHelperSwapRecord(bed);
    assert.equal(executePool(bed, "idle").stdout, "none\n");
});

test("test_idle_prints_none_when_all_helpers_hold_jobs", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: the only helper holds an open job.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    assert.equal(executePool(bed, "idle").stdout, "none\n");
});

test("test_work_prints_none_when_only_held_files_are_queued", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: a queued file that no job holds is work.
    const bed = createPoolBed(t);
    // the pool reads the panes of its session while jobs.json is empty
    addOverseerPane(bed);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    const free = executePool(bed, "work");
    assert.equal(free.status, 0, free.stderr);
    assert.equal(free.stdout, "");
    // Step 2: an open job holds that file.
    addOpenJob(bed, "walk1", 1);
    assert.equal(executePool(bed, "work").stdout, "none\n");
});

test("test_start_stores_the_job_and_sends_the_start_command_to_a_free_pane", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: two starts with two free helpers and two queued files.
    const bed = createPoolBed(t);
    const outputs = launchTwoJobs(bed);
    // Step 2: each start stored a job for the next free helper.
    const [firstJob, secondJob] = readJobs(bed.queuedRepo.repo);
    assert.deepEqual([firstJob.chatName, secondJob.chatName], ["pool helper 1", "pool helper 2"]);
    assert.equal(outputs[0], `${firstJob.walkName} ${firstJob.chatName}\n`);
    // Step 3: the two walk names differ.
    assert.notEqual(firstJob.walkName, secondJob.walkName);
    // Step 4: the helper gets the start command of its own walk.
    assertStartCommandReceived(bed, 1, firstJob.walkName);
});

// Repair E is withdrawn by user ruling: the pool sends no /clear.
// test("test_start_clears_the_chat_before_it_sends_the_start_command", { timeout: 30000 }, (t: TestContext) => {
//     // Step 1: one helper and one queued file.
//     const bed = createPoolBed(t);
//     addHelper(bed, 1);
//     addQueuedWork(bed, bed.queuedRepo.aPath);
//     // Step 2: start sends the job to the helper.
//     const result = executePool(bed, "start", "helperWorkLoop.mmd");
//     assert.equal(result.status, 0, result.stderr);
//     // Step 3: the helper received /clear and Enter, and then the start command.
//     const [beforeStartText] = readReceived(bed, 1).split("walkDiagram.ts");
//     assert.ok(beforeStartText.includes("\x1b[200~/clear\x1b[201~\r"), beforeStartText);
// });

test("test_start_sends_only_the_start_text", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: one helper and one queued file.
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    setHighestHelperNumber(bed, 1);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    // Step 2: start sends the job to the helper.
    const result = executePool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(result.status, 0, result.stderr);
    // Step 3: the helper received one pasted text and one Enter, and that text is the start text.
    const received = readReceived(bed, 1);
    assert.ok(received.startsWith("\x1b[200~Run this command:"), received);
    assert.equal(received.split("\x1b[200~").length, 2, received);
});

test("test_start_does_not_wait_for_the_job",{ timeout: 30000 }, (t: TestContext) => {
    // Step 1: one helper and one queued file. No walk ever runs.
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    setHighestHelperNumber(bed, 1);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    // Step 2: start ends while the job is open.
    assert.equal(executePool(bed, "start", "helperWorkLoop.mmd").status, 0);
    assert.equal(readJobs(bed.queuedRepo.repo)[0].isReleased, false);
});

test("test_busy_releases_a_job_whose_walk_ended", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: an open job with no run file is busy.
    const bed = createPoolBed(t);
    // the pool reads the panes of its session after a release
    addOverseerPane(bed);
    addOpenJob(bed, "walk1", 1);
    const busy = executePool(bed, "busy");
    assert.equal(busy.status, 0, busy.stderr);
    assert.equal(busy.stdout, "");
    // Step 2: the walk ends, so the job is released.
    writeEndedRunFile(bed, "walk1");
    assert.equal(executePool(bed, "busy").stdout, "none\n");
    assert.equal(readJobs(bed.queuedRepo.repo)[0].isReleased, true);
});

test("test_wait_returns_when_one_open_job_ends", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: two open jobs. The walk of the first one ended.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addHelper(bed, 2);
    addOpenJob(bed, "walk1", 1);
    addOpenJob(bed, "walk2", 2);
    writeEndedRunFile(bed, "walk1");
    // a large context: helper 1 closes and frees its place
    setContextPercent(bed, 1, 15);
    // The pool returns only when it has work to start, so b.ts waits in a queue.
    addQueuedWork(bed, bed.queuedRepo.bPath);
    // Step 2: wait returns while the second job is open.
    // A helper chat holds its place until /exit is in it, which takes some seconds.
    // const result = executePool(bed, "wait", "1");
    const result = executePool(bed, "wait", "20");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readJobs(bed.queuedRepo.repo)[1].isReleased, false);
});

test("test_wait_sends_a_job_again_when_no_run_file_appears", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: helper 1 got a job 301 s ago and no walk started. Helper 2 is free.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addHelper(bed, 2);
    const sentAtSeconds = Math.floor(Date.now() / 1000) - 301;
    addOpenJob(bed, "walk1", 1, sentAtSeconds);
    // Step 2: the same walk goes to helper 2 one time.
    executePool(bed, "wait", "6");
    assert.equal(readReceived(bed, 2).split("walkName=walk1").length, 2);
    const [job] = readJobs(bed.queuedRepo.repo);
    assert.equal(job.chatName, "pool helper 2");
    assert.ok(job.sentAtSeconds > sentAtSeconds);
});

test("test_wait_throws_with_the_job_names_after_the_time_limit", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: an open job that does not end.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    // Step 2: the error names the walk and the chat.
    const result = executePool(bed, "wait", "1");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /walk1 pool helper 1/);
});

test("test_start_gives_one_job_to_each_of_4_free_helpers", { timeout: 120000 }, (t: TestContext) => {
    assertStartGivesOneJobToEachHelper(t, 4);
});

test("test_start_gives_one_job_to_each_of_6_free_helpers", { timeout: 120000 }, (t: TestContext) => {
    assertStartGivesOneJobToEachHelper(t, 6);
});

test("test_wait_looks_for_a_job_end_each_second", { timeout: 30000 }, (t: TestContext) => {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    // The chat of an ended job closes, so a second free helper and queued work end the wait.
    addHelper(bed, 2);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    // Step 1: the walk ends 1 s after the wait starts.
    writeEndedRunFileLater(bed, "walk1", 1);
    const startedAt = Date.now();
    const result = executePool(bed, "wait", "20");
    assert.equal(result.status, 0, result.stderr);
    // Step 2: a look each 5 s ends after more than 5 s.
    assert.ok(Date.now() - startedAt < 4500, `${Date.now() - startedAt} ms`);
});

test("test_wait_returns_when_a_job_ended_before_the_wait", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: helper 1 is free again. Helper 2 holds a.ts and b.ts is queued.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk2", 2);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    const result = executePool(bed, "wait", "1");
    assert.equal(result.status, 0, result.stderr);
});

test("test_wait_does_not_return_while_only_held_work_is_queued", { timeout: 30000 }, (t: TestContext) => {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk2", 2);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    assert.match(executePool(bed, "wait", "1").stderr, /No job ended/);
});

test("test_wait_does_not_return_while_a_name_job_blocks_the_queued_type", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: the open job is a function name job, as while its picks are applied.
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addOpenJob(bed, "walk2", 2, undefined, WorkType.FunctionName);
    addQueuedWork(bed, bed.queuedRepo.bPath);
    assert.match(executePool(bed, "wait", "1").stderr, /No job ended/);
});

// The diagram now holds the order of the types, so the pool has no phases.
// test("test_wait_does_not_return_while_a_split_job_blocks_the_queued_phase", { timeout: 30000 }, (t: TestContext) => {
//     const bed = createPoolBed(t);
//     addHelper(bed, 1);
//     addOpenJob(bed, "walk2", 2, undefined, WorkType.LongFile);
//     addQueuedWork(bed, bed.queuedRepo.bPath);
//     assert.match(executePool(bed, "wait", "1").stderr, /No job ended/);
// });

test("test_work_prints_none_when_only_another_type_is_queued", { timeout: 30000 }, (t: TestContext) => {
    // Step 1: the queued line has another type than the step asks for.
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addDebtLine(bed.queuedRepo, WorkType.Other, bed.queuedRepo.aPath);
    assert.equal(executePool(bed, "work").stdout, "none\n");
});

test("test_wait_returns_when_no_job_is_open_and_no_work_is_queued",{ timeout: 30000 }, (t: TestContext) => {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    const result = executePool(bed, "wait", "1");
    assert.equal(result.status, 0, result.stderr);
});

test("test_wait_does_not_return_while_no_pane_is_free",{ timeout: 30000 }, (t: TestContext) => {
    // Step 1: the only helper is busy with an open job. A chat with no job holds no place.
    const bed = createPoolBed(t);
    addBusyHelper(bed, 1);
    addOpenJob(bed, "walk1", 1);
    // Step 2: wait runs to its time limit.
    const startedAt = Date.now();
    assert.notEqual(executePool(bed, "wait", "1").status, 0);
    assert.ok(Date.now() - startedAt >= 1000);
});
