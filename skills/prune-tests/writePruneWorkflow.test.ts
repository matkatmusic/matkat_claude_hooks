import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildTestWorkflow, createChunks } from "./workflowTestHelpers.ts";
import { writePruneWorkflow } from "./writePruneWorkflow.ts";

test("test_the_filled_script_holds_the_chunks_and_no_placeholder", () => {
    // Step: each placeholder gets its value.
    const script = buildTestWorkflow(createChunks(2), 5);
    assert.ok(script.includes(JSON.stringify(createChunks(2))));
    assert.doesNotMatch(script, /__[A-Z_]+__/);
});

test("test_a_title_that_looks_like_a_placeholder_stays_text", () => {
    // Step: a filled value is not read again.
    const script = buildTestWorkflow([{ files: [{ file: "a.test.ts", titles: ["__MAX_AGENTS__ $& stays"] }] }], 5);
    assert.ok(script.includes("__MAX_AGENTS__ $& stays"));
});

test("test_the_script_is_written_into_the_output_folder", () => {
    // Step: the Workflow tool gets this path.
    const folder = mkdtempSync(`${tmpdir()}/prune-workflow-`);
    const scriptPath = writePruneWorkflow(folder, { chunks: createChunks(1), maxAgents: 1, verdictsFolder: `${folder}/verdicts`, repoRoot: folder });
    assert.equal(scriptPath, `${folder}/pruneTests.workflow.js`);
    assert.match(readFileSync(scriptPath, "utf8"), /^export const meta = \{/);
});
