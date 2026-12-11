import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executePruneWorkflow } from "./workflowTestHelpers.ts";

test("test_a_chunk_with_no_proposed_prune_gets_no_judge", async () => {
    // Step: only the proposing agent runs.
    const run = await executePruneWorkflow({ chunkCount: 1, maxAgents: 5 });
    assert.deepEqual(run.labels, ["propose:0"]);
});

test("test_two_proposed_prunes_get_one_judge", async () => {
    // Step: one judge for the chunk, not one for each test.
    const run = await executePruneWorkflow({ chunkCount: 1, maxAgents: 5, pruneCounts: { 0: 2 } });
    assert.deepEqual(run.labels, ["propose:0", "judge:0"]);
    assert.deepEqual(run.report, { chunks: 1, proposed: 2, judged: 1, failedChunks: [] });
});

test("test_two_chunks_and_five_agents_give_two_workers", async () => {
    // Step: no more workers than chunks.
    const run = await executePruneWorkflow({ chunkCount: 2, maxAgents: 5 });
    assert.equal(run.workerCount, 2);
});

test("test_no_more_than_eight_agents_run_at_one_time", async () => {
    // Step: 20 asked, 30 chunks, each with a judge.
    const pruneCounts: Record<number, number> = {};
    for (let index = 0; index < 30; index++)
        pruneCounts[index] = 1;
    const run = await executePruneWorkflow({ chunkCount: 30, maxAgents: 20, pruneCounts });
    assert.equal(run.maxInFlight, 8);
    assert.equal(run.report.judged, 30);
});

test("test_a_dead_agent_is_reported_and_the_other_chunks_still_run", async () => {
    // Step: one worker, so the pool must go on after the dead chunk.
    const run = await executePruneWorkflow({ chunkCount: 3, maxAgents: 1, pruneCounts: { 0: null } });
    assert.deepEqual(run.report.failedChunks, [0]);
    assert.deepEqual(run.labels, ["propose:0", "propose:1", "propose:2"]);
});

test("test_a_dead_judge_is_reported_and_not_counted", async () => {
    // Step: chunk 0 loses its judge, chunk 1 keeps its judge.
    const run = await executePruneWorkflow({ chunkCount: 2, maxAgents: 1, pruneCounts: { 0: 1, 1: 1 }, deadJudges: [0] });
    assert.deepEqual(run.report, { chunks: 2, proposed: 2, judged: 1, failedChunks: [0] });
});

test("test_a_judge_that_wrote_no_verdict_file_is_reported_and_not_counted", async () => {
    // Step: the judge of chunk 0 answers, but it wrote no file.
    const run = await executePruneWorkflow({ chunkCount: 2, maxAgents: 1, pruneCounts: { 0: 1, 1: 1 }, unwrittenJudges: [0] });
    assert.deepEqual(run.report, { chunks: 2, proposed: 2, judged: 1, failedChunks: [0] });
});

test("test_the_proposing_agent_gets_the_records_and_the_repo_root", async () => {
    // Step: the program makes file and testname, so the agent cannot mistype them.
    const run = await executePruneWorkflow({ chunkCount: 1, maxAgents: 1 });
    assert.ok(run.prompts[0].includes(JSON.stringify([{ file: "t0.test.ts", testname: "test_0", verdict: "", reason: "" }])));
    assert.ok(run.prompts[0].includes("/repo"));
    assert.ok(run.prompts[0].includes("/out/verdicts/proposed-0.json"));
});
