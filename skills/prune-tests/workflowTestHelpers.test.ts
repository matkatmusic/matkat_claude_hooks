// No test, because the function calls code the script could not trace: - executePruneWorkflow
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildTestWorkflow, createChunks } from "./workflowTestHelpers.ts";

test("test_createChunks_with_zero_returns_an_empty_list", () => {
    // Step: ask for zero chunks.
    const chunks = createChunks(0);
    // Step: the list is empty.
    assert.deepEqual(chunks, []);
});

test("test_createChunks_returns_one_chunk_per_count", () => {
    // Step: ask for three chunks.
    const chunks = createChunks(3);
    // Step: the list has three chunks.
    assert.equal(chunks.length, 3);
});

test("test_createChunks_names_the_file_and_title_of_the_first_chunk_from_index_zero", () => {
    // Step: ask for one chunk.
    const chunks = createChunks(1);
    // Step: the chunk holds the file t0.test.ts with the title test_0.
    assert.deepEqual(chunks, [{ files: [{ file: "t0.test.ts", titles: ["test_0"] }] }]);
});

test("test_createChunks_names_the_last_chunk_from_the_last_index", () => {
    // Step: ask for three chunks.
    const chunks = createChunks(3);
    // Step: the last chunk holds the file t2.test.ts with the title test_2.
    assert.deepEqual(chunks[2], { files: [{ file: "t2.test.ts", titles: ["test_2"] }] });
});

test("test_buildTestWorkflow_writes_the_agent_limit_as_a_value", () => {
    // Step: build the script with a limit of 7 agents.
    const script = buildTestWorkflow(createChunks(1), 7);
    // Step: the script sets maxAgents to 7.
    assert.match(script, /^const maxAgents = 7$/m);
});

test("test_buildTestWorkflow_writes_the_fixed_folder_and_repository_values", () => {
    // Step: build the script.
    const script = buildTestWorkflow(createChunks(1), 1);
    // Step: the script holds the verdicts folder and the repository root as strings.
    assert.match(script, /^const verdictsFolder = "\/out\/verdicts"$/m);
    assert.match(script, /^const repoRoot = "\/repo"$/m);
});

test("test_buildTestWorkflow_with_no_chunks_writes_an_empty_chunk_list", () => {
    // Step: build the script with no chunks.
    const script = buildTestWorkflow([], 1);
    // Step: the script sets chunks to an empty list.
    assert.match(script, /^const chunks = \[\]$/m);
});

test("test_buildTestWorkflow_leaves_no_placeholder_behind", () => {
    // Step: build the script.
    const script = buildTestWorkflow(createChunks(2), 3);
    // Step: no placeholder of the form __NAME__ stays in the text.
    assert.doesNotMatch(script, /__[A-Z_]+__/);
});
