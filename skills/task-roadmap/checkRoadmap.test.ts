import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { validateRoadmap } from "./checkRoadmap.ts";
import { assertValidateRoadmapThrows, buildEntry, containsFailureText, createFixture, executeCheck, getCheckScriptPath } from "./checkRoadmapTestHelpers.ts";

test("a correct file passes with no failure and no prose line", () => {
    // Setup: open tasks 1 and 2, closed task 3, all with a valid element.
    const entries = [buildEntry(1), buildEntry(2, { blockedBy: 1 }), buildEntry(3, { completed: "2026-11-13T09:30:00Z" })];
    // Action: check the file.
    const result = executeCheck({ 1: "pending", 2: "pending", 3: "completed" }, entries);
    // Verification: nothing to report.
    assert.deepEqual(result.failures, []);
    assert.deepEqual(result.proseLines, []);
});

test("a file that is not JSON throws", () => {
    // Setup: a roadmap file with broken text.
    const fixture = createFixture({ 1: "pending" }, "[{");
    // Action and verification: the check throws.
    assertValidateRoadmapThrows(fixture);
});

test("a file that is not an array fails", () => {
    // Setup: a roadmap file that holds an object.
    const fixture = createFixture({ 1: "pending" }, "{}");
    // Action: check the file.
    const result = validateRoadmap(fixture.roadmapFile, fixture.taskFolder);
    // Verification: one failure says so.
    assert.equal(containsFailureText(result.failures, "not an array"), true);
});

test("an em dash anywhere in the file fails", () => {
    // Setup: the status text holds an em dash.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1, { status: `done ${String.fromCharCode(8212)} mostly` })]);
    // Verification: a failure names the em dash.
    assert.equal(containsFailureText(result.failures, "em dash"), true);
});

test("the script exits 0 and prints roadmap check passed for a correct file", () => {
    // Setup: one open task with a valid element.
    const fixture = createFixture({ 1: "pending" }, JSON.stringify([buildEntry(1)]));
    // Action: run the script.
    const result = spawnSync("bun", [getCheckScriptPath(), fixture.roadmapFile, fixture.taskFolder], { encoding: "utf8" });
    // Verification: exit 0 and the pass line.
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), "roadmap check passed");
});

test("the script exits 1 and prints one line per failure for a bad file", () => {
    // Setup: open task 1 is missing from the file.
    const fixture = createFixture({ 1: "pending" }, "[]");
    // Action: run the script.
    const result = spawnSync("bun", [getCheckScriptPath(), fixture.roadmapFile, fixture.taskFolder], { encoding: "utf8" });
    // Verification: exit 1 and the failure line.
    assert.equal(result.status, 1);
    assert.equal(result.stdout.trim(), "task 1: open task has no element");
});
