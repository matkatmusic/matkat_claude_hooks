// The test step repairs one chunk of linked test files per agent, one chunk after another.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createTestChunk } from "./loopWorkflowTestHelper.ts";
import { createLinkedGroup, executeRedThenGreen, listRepairCalls } from "./clearDebtLoopTestChunks.workflowTestHelpers.ts";

test("test_thirteen_linked_test_files_get_four_agents_one_after_the_other", async () => {
    // Regression: the chunks hold 4, 3, 3 and 3 test files.
    const run = await executeRedThenGreen([createLinkedGroup("a", 4, 3, 3, 3)], {}, 2);
    assert.equal(run.maxInFlight, 1);
    assert.deepEqual(listRepairCalls(run), ["test-repair:/repo/a0x0.test.ts", "test-repair:/repo/a1x0.test.ts", "test-repair:/repo/a2x0.test.ts", "test-repair:/repo/a3x0.test.ts"]);
    // the first agent gets its 4 test files, and the file list is the union of the chunk
    const prompt = run.promptsByLabel["test-repair:/repo/a0x0.test.ts"];
    assert.ok(prompt.includes("/repo/a0x3.test.ts"));
    assert.ok(prompt.includes("/repo/a-shared.ts"));
    assert.ok(!prompt.includes("/repo/a1x0.test.ts"));
});

test("test_two_groups_run_their_first_chunks_at_the_same_time", async () => {
    const run = await executeRedThenGreen([createLinkedGroup("a", 1, 1), createLinkedGroup("b", 1, 1)], {}, 2);
    assert.equal(run.maxInFlight, 2);
    assert.equal(listRepairCalls(run).length, 4);
});

test("test_more_groups_than_helpers_never_run_more_than_max_helpers", async () => {
    const groups = [createLinkedGroup("a", 1), createLinkedGroup("b", 1), createLinkedGroup("c", 1), createLinkedGroup("d", 1), createLinkedGroup("e", 1)];
    const run = await executeRedThenGreen(groups, {}, 2);
    assert.equal(run.maxInFlight, 2);
    assert.equal(listRepairCalls(run).length, 5);
});

test("test_a_dead_agent_in_the_middle_of_a_group_loses_only_its_chunk", async () => {
    // The agent of the second chunk dies. The third chunk still runs.
    const run = await executeRedThenGreen([createLinkedGroup("a", 2, 2, 2)], { "test-repair:/repo/a1x0.test.ts": [null] }, 2);
    assert.equal(listRepairCalls(run).length, 3);
    assert.deepEqual(run.report.filesWithoutReport, ["/repo/a1x0.test.ts", "/repo/a1x1.test.ts"]);
});

test("test_the_prompt_lists_each_test_file_with_its_own_test_names", async () => {
    const first = { sourcePath: "/repo/a.test.ts", testNames: ["a one", "a two"], fileSet: ["/repo/a.test.ts"] };
    const second = { sourcePath: "/repo/b.test.ts", testNames: ["b one"], fileSet: ["/repo/b.test.ts"] };
    const run = await executeRedThenGreen([[createTestChunk(first, second)]], {}, 2);
    const prompt = run.promptsByLabel["test-repair:/repo/a.test.ts"];
    // each name stands after its own file and before the next file
    const order = [prompt.indexOf("/repo/a.test.ts"), prompt.indexOf("a one"), prompt.indexOf("a two"), prompt.indexOf("/repo/b.test.ts"), prompt.indexOf("b one")];
    assert.ok(order[0] >= 0);
    for (let index = 1; index < order.length; index++)
        assert.ok(order[index] > order[index - 1], `position ${index}`);
});

// Obsolete: the record answer comes from the answer file, so the runner has no schema for it.
// async function assertTheRecordSchemaRequiresGroupsOfChunks(): Promise<void> {
//     const run = await executeRedThenGreen([createLinkedGroup("a", 1)], {}, 2);
//     const schema = run.optionsByLabel["program:recordFailingTests"].schema!;
//     assert.ok(schema.required.includes("groups"));
//     assert.deepEqual(schema.properties.groups.items.items.required, ["jobs", "fileSet"]);
//     assert.deepEqual(schema.properties.groups.items.items.properties.jobs.items.required, ["sourcePath", "testNames", "fileSet"]);
// }
// test("test_the_record_schema_requires_groups_of_chunks", assertTheRecordSchemaRequiresGroupsOfChunks);
