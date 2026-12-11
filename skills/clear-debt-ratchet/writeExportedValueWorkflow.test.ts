import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { getExportedValueWorkflowCopyPath, getFixWorkflowCopyPath, getPromptsFolder } from "./fixWorkflowFolder.ts";
import { buildExportedValueWorkflow, writeExportedValueWorkflowCopy } from "./writeExportedValueWorkflow.ts";
import { createBatches, createProjectTop } from "./writeExportedValueWorkflowTestHelpers.ts";

test("test_one_prompt_file_exists_for_each_job", () => {
    // Setup: 3 jobs, two of them with the same base name.
    const projectTop = createProjectTop();
    // Action: write the copy.
    const written = writeExportedValueWorkflowCopy(2, projectTop, createBatches());
    // Verification: one prompt file for each job.
    assert.deepEqual(readdirSync(getPromptsFolder(projectTop)).sort(), ["value-1-a.ts.md", "value-2-b.ts.md", "value-3-a.ts.md"]);
    assert.equal(written.jobCount, 3);
});

test("test_prompt_file_holds_the_allowed_verbs", () => {
    // Setup: the verb list of the eslint config.
    const verbs: string[] = require("../../debt-ratchet/eslint.config.js").FUNCTION_VERBS;
    const projectTop = createProjectTop();
    // Action: write the copy.
    writeExportedValueWorkflowCopy(2, projectTop, createBatches());
    // Verification: a prompt file holds the list.
    assert.ok(readFileSync(`${getPromptsFolder(projectTop)}/value-1-a.ts.md`, "utf8").includes(verbs.join(", ")));
});

test("test_prompt_files_of_the_fix_step_stay", () => {
    // Setup: a prompt file that the fix step wrote.
    const projectTop = createProjectTop();
    mkdirSync(getPromptsFolder(projectTop), { recursive: true });
    writeFileSync(`${getPromptsFolder(projectTop)}/1-c.ts.md`, "x\n");
    // Action: write the copy.
    writeExportedValueWorkflowCopy(2, projectTop, createBatches());
    // Verification: the file is still there.
    assert.ok(existsSync(`${getPromptsFolder(projectTop)}/1-c.ts.md`));
});

test("test_workflow_copy_holds_each_batch_in_order", () => {
    // Setup: 2 batches.
    const projectTop = createProjectTop();
    const folder = getPromptsFolder(projectTop);
    // Action: write the copy.
    const written = writeExportedValueWorkflowCopy(2, projectTop, createBatches());
    // Verification: the copy is at the copy path and holds the batches in order.
    const firstBatch = [["/p/a.ts", `${folder}/value-1-a.ts.md`], ["/p/b.ts", `${folder}/value-2-b.ts.md`]];
    const batches = [firstBatch, [["/q/a.ts", `${folder}/value-3-a.ts.md`]]];
    assert.equal(written.scriptPath, getExportedValueWorkflowCopyPath(projectTop));
    assert.equal(dirname(written.scriptPath), dirname(getFixWorkflowCopyPath(projectTop)));
    assert.equal(basename(written.scriptPath), "clearDebtExportedValues.workflow.js");
    assert.ok(readFileSync(written.scriptPath, "utf8").includes(JSON.stringify(batches)));
});

test("test_workflow_copy_has_no_placeholder_left", () => {
    // Action: write the copy.
    const written = writeExportedValueWorkflowCopy(2, createProjectTop(), createBatches());
    // Verification: no placeholder stays.
    assert.doesNotMatch(readFileSync(written.scriptPath, "utf8"), /__[A-Z_]+__/);
});

test("test_template_placeholder_without_value_throws", () => {
    // Verification: the error names the placeholder.
    assert.throws(buildExportedValueWorkflow.bind(null, "const other = __OTHER_VALUE__", [], 1), /__OTHER_VALUE__/);
});
