import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateRoadmap } from "./checkRoadmap.ts";

function getCheckScriptPath(): string {
    return join(import.meta.dirname, "checkRoadmap.ts");
}

function buildEntry(taskNumber: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return { taskNumber, started: "", session: [], status: "", branch: "", lastUpdated: "", blockedBy: "", completed: "", ...overrides };
}

function createFixture(taskStatuses: Record<number, string>, roadmapText: string): { roadmapFile: string; taskFolder: string } {
    const rootFolder = mkdtempSync(join(tmpdir(), "check-roadmap-"));
    const taskFolder = join(rootFolder, "tasks");
    mkdirSync(taskFolder);
    for (const [taskNumber, status] of Object.entries(taskStatuses))
        writeFileSync(join(taskFolder, `${taskNumber}.json`), JSON.stringify({ id: taskNumber, subject: "s", description: "d", status }));
    const roadmapFile = join(rootFolder, "roadmap.json");
    writeFileSync(roadmapFile, roadmapText);
    return { roadmapFile, taskFolder };
}

function executeCheck(taskStatuses: Record<number, string>, entries: unknown[]) {
    const fixture = createFixture(taskStatuses, JSON.stringify(entries));
    return validateRoadmap(fixture.roadmapFile, fixture.taskFolder);
}

function containsFailureText(failures: string[], text: string): boolean {
    for (const failure of failures) {
        const isMatch = failure.includes(text);
        if (isMatch)
            return true;
    }
    return false;
}

function assertCorrectFilePassesWithNoFailureAndNoProseLine(): void {
    // Setup: open tasks 1 and 2, closed task 3, all with a valid element.
    const entries = [buildEntry(1), buildEntry(2, { blockedBy: 1 }), buildEntry(3, { completed: "2026-11-13T09:30:00Z" })];
    // Action: check the file.
    const result = executeCheck({ 1: "pending", 2: "pending", 3: "completed" }, entries);
    // Verification: nothing to report.
    assert.deepEqual(result.failures, []);
    assert.deepEqual(result.proseLines, []);
}

function assertFileThatIsNotJsonThrows(): void {
    // Setup: a roadmap file with broken text.
    const fixture = createFixture({ 1: "pending" }, "[{");
    function validateBrokenFixture(): void {
        validateRoadmap(fixture.roadmapFile, fixture.taskFolder);
    }
    // Action and verification: the check throws.
    assert.throws(validateBrokenFixture);
}

function assertFileThatIsNotAnArrayFails(): void {
    // Setup: a roadmap file that holds an object.
    const fixture = createFixture({ 1: "pending" }, "{}");
    // Action: check the file.
    const result = validateRoadmap(fixture.roadmapFile, fixture.taskFolder);
    // Verification: one failure says so.
    assert.equal(containsFailureText(result.failures, "not an array"), true);
}

function assertEmDashAnywhereInTheFileFails(): void {
    // Setup: the status text holds an em dash.  Action: check the file.
    const result = executeCheck({ 1: "pending" }, [buildEntry(1, { status: `done ${String.fromCharCode(8212)} mostly` })]);
    // Verification: a failure names the em dash.
    assert.equal(containsFailureText(result.failures, "em dash"), true);
}

function assertScriptExitsZeroAndPrintsRoadmapCheckPassedForACorrectFile(): void {
    // Setup: one open task with a valid element.
    const fixture = createFixture({ 1: "pending" }, JSON.stringify([buildEntry(1)]));
    // Action: run the script.
    const result = spawnSync("bun", [getCheckScriptPath(), fixture.roadmapFile, fixture.taskFolder], { encoding: "utf8" });
    // Verification: exit 0 and the pass line.
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), "roadmap check passed");
}

function assertScriptExitsOneAndPrintsOneLinePerFailureForABadFile(): void {
    // Setup: open task 1 is missing from the file.
    const fixture = createFixture({ 1: "pending" }, "[]");
    // Action: run the script.
    const result = spawnSync("bun", [getCheckScriptPath(), fixture.roadmapFile, fixture.taskFolder], { encoding: "utf8" });
    // Verification: exit 1 and the failure line.
    assert.equal(result.status, 1);
    assert.equal(result.stdout.trim(), "task 1: open task has no element");
}

test("a correct file passes with no failure and no prose line", assertCorrectFilePassesWithNoFailureAndNoProseLine);

test("a file that is not JSON throws", assertFileThatIsNotJsonThrows);

test("a file that is not an array fails", assertFileThatIsNotAnArrayFails);

test("an em dash anywhere in the file fails", assertEmDashAnywhereInTheFileFails);

test("the script exits 0 and prints roadmap check passed for a correct file", assertScriptExitsZeroAndPrintsRoadmapCheckPassedForACorrectFile);

test("the script exits 1 and prints one line per failure for a bad file", assertScriptExitsOneAndPrintsOneLinePerFailureForABadFile);
