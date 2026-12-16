import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createFolder } from "./skillBodyTestHelper.ts";
// import { SketchBlock } from "./sketchBlock.ts";

// test("test_checkCodeChange_prints_the_block_and_the_test_step_lines", () => {
test("test_checkCodeChange_prints_the_test_step_lines_and_no_block", () => {
    // a repo with one file
    const repo = createFolder();
    writeFileSync(`${repo}/a.txt`, "x\n");
    const run = spawnSync("bun", [`${import.meta.dirname}/checkCodeChange.ts`], { cwd: repo, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const answer = JSON.parse(run.stdout);
    // assert.equal(answer.block, SketchBlock.B_RUN_FULL_TEST_SUITE);
    assert.equal(answer.block, undefined);
    assert.ok(Array.isArray(answer.testStepLines));
    assert.deepEqual(answer.submodulesWithoutTestCommand, []);
});
