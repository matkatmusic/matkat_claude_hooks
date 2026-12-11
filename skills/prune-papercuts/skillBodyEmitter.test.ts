#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildSkillBody, computeHelperLineRanges } from "./skillBodyEmitter.ts";
import { createProjectFolderWithLog } from "./skillBodyEmitterTestHelpers.ts";

test("computeHelperLineRanges covers every line once in order", () => {
    const ranges = computeHelperLineRanges(100);
    assert.equal(ranges[0][0], 1);
    assert.equal(ranges[ranges.length - 1][1], 100);
    for (let index = 1; index < ranges.length; index++)
        assert.equal(ranges[index][0], ranges[index - 1][1] + 1);
});

test("computeHelperLineRanges uses one helper for a short log", () => {
    assert.deepEqual(computeHelperLineRanges(7), [[1, 7]]);
});

test("computeHelperLineRanges uses at most six helpers", () => {
    const ranges = computeHelperLineRanges(400);
    assert.equal(ranges.length, 6);
    assert.equal(ranges[5][1], 400);
});

test("computeHelperLineRanges throws for an empty log", () => {
    assert.throws(computeHelperLineRanges.bind(null, 0), /empty/);
});

test("buildSkillBody prints one range for each helper", () => {
    const projectFolder = createProjectFolderWithLog("a\nb\nc\n");
    const body = buildSkillBody(projectFolder, "2026-11-24");
    assert.ok(body.includes("lines 1 to 3"));
});

test("buildSkillBody writes the prune file with only the end record", () => {
    const projectFolder = createProjectFolderWithLog("a\n");
    buildSkillBody(projectFolder, "2026-11-24");
    const pruneFileText = readFileSync(join(projectFolder, "plans", "2026-11-24-papercuts-prune.json"), "utf8");
    assert.deepEqual(JSON.parse(pruneFileText), [{ end: true }]);
});

test("buildSkillBody prints the validate command for the prune file", () => {
    const projectFolder = createProjectFolderWithLog("a\n");
    const body = buildSkillBody(projectFolder, "2026-11-24");
    assert.ok(body.includes(`jq -e`));
    assert.ok(body.includes(`jq -e '[.[] | select(.line != null) | .line] | length == (unique | length)' "${join(projectFolder, "plans", "2026-11-24-papercuts-prune.json")}"`));
});

test("buildSkillBody throws when the log is missing", () => {
    const projectFolder = createProjectFolderWithLog(undefined);
    assert.throws(buildSkillBody.bind(null, projectFolder, "2026-11-24"), /papercuts\.md/);
});

test("buildSkillBody fills in the project folder and the log path", () => {
    const projectFolder = createProjectFolderWithLog("a\nb\nc\n");
    const body = buildSkillBody(projectFolder, "2026-11-24");
    assert.ok(body.includes(join(projectFolder, ".claude", "papercuts.md")));
    assert.ok(!body.includes("<PROJECT>"));
});

test("buildSkillBody fills in the prune file path with the date", () => {
    const projectFolder = createProjectFolderWithLog("a\n");
    const body = buildSkillBody(projectFolder, "2026-11-24");
    assert.ok(body.includes(join(projectFolder, "plans", "2026-11-24-papercuts-prune.json")));
});

test("buildSkillBody fills in the line count of the log", () => {
    const projectFolder = createProjectFolderWithLog("a\nb\nc\n");
    const body = buildSkillBody(projectFolder, "2026-11-24");
    assert.ok(body.includes("3 lines"));
});
