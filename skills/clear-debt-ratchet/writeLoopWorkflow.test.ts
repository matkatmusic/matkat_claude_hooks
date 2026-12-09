import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { buildLoopWorkflow, writeLoopWorkflowCopy } from "./writeLoopWorkflow.ts";

function writeCopy(): { projectTop: string; scriptPath: string; text: string } {
    const projectTop = mkdtempSync(`${tmpdir()}/loop workflow-`);
    const scriptPath = writeLoopWorkflowCopy(6, 3, projectTop);
    return { projectTop, scriptPath, text: readFileSync(scriptPath, "utf8") };
}

function assertCopyIsAtTheCopyPath(): void {
    const { projectTop, scriptPath } = writeCopy();
    assert.equal(scriptPath, getLoopWorkflowCopyPath(projectTop));
}
test("test_loop_copy_is_at_the_copy_path", assertCopyIsAtTheCopyPath);

function assertCopyHasNoPlaceholderLeft(): void {
    assert.doesNotMatch(writeCopy().text, /__[A-Z_]+__/);
}
test("test_loop_copy_has_no_placeholder_left", assertCopyHasNoPlaceholderLeft);

function assertCopyHoldsTheFourValues(): void {
    const { projectTop, text } = writeCopy();
    assert.ok(text.includes("const maxHelpers = 6\n"));
    assert.ok(text.includes("const filesPerAgent = 3\n"));
    assert.ok(text.includes(`const skillFolder = ${JSON.stringify(import.meta.dirname)}\n`));
    assert.ok(text.includes(`const repoRoot = ${JSON.stringify(projectTop)}\n`));
}
test("test_loop_copy_holds_the_four_values", assertCopyHoldsTheFourValues);

function buildWithMissingPlaceholder(): string {
    return buildLoopWorkflow("const other = __OTHER_VALUE__", { maxHelpers: 1, filesPerAgent: 1, skillFolder: "/s", repoRoot: "/r" });
}

function assertPlaceholderWithoutValueThrows(): void {
    assert.throws(buildWithMissingPlaceholder, /__OTHER_VALUE__/);
}
test("test_loop_placeholder_without_value_throws", assertPlaceholderWithoutValueThrows);
