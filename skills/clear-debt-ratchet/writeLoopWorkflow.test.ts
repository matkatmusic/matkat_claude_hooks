import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { buildLoopWorkflow } from "./writeLoopWorkflow.ts";
import { writeCopy } from "./writeLoopWorkflowTestHelpers.ts";

test("test_loop_copy_is_at_the_copy_path", () => {
    const { projectTop, scriptPath } = writeCopy();
    assert.equal(scriptPath, getLoopWorkflowCopyPath(projectTop));
});

test("test_loop_copy_has_no_placeholder_left", () => {
    assert.doesNotMatch(writeCopy().text, /__[A-Z_]+__/);
});

test("test_loop_copy_holds_the_four_values", () => {
    const { projectTop, text } = writeCopy();
    assert.ok(text.includes("const maxHelpers = 6\n"));
    assert.ok(text.includes("const filesPerAgent = 3\n"));
    assert.ok(text.includes(`const skillFolder = ${JSON.stringify(import.meta.dirname)}\n`));
    assert.ok(text.includes(`const repoRoot = ${JSON.stringify(projectTop)}\n`));
});

test("test_loop_placeholder_without_value_throws", () => {
    const loopValues = { maxHelpers: 1, filesPerAgent: 1, skillFolder: "/s", repoRoot: "/r" };
    assert.throws(buildLoopWorkflow.bind(null, "const other = __OTHER_VALUE__", loopValues), /__OTHER_VALUE__/);
});
