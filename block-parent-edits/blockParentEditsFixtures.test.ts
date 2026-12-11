#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { collectMismatchesForSession } from "./blockParentEditsFixturesTestHelpers.ts";

test("real taskTools-86 fable transcripts: hook decisions match hand-labeled expected.json", () => {
    const fixturesDir = `${import.meta.dirname}/fixtures/block-parent-edits`;
    const expected = JSON.parse(readFileSync(`${fixturesDir}/expected.json`, "utf8"));
    const sessionIds = Object.keys(expected);
    const mismatches: string[] = [];
    for (let s = 0; s < sessionIds.length; s++) {
        const sessionId = sessionIds[s];
        mismatches.push(...collectMismatchesForSession(fixturesDir, sessionId, expected[sessionId]));
    }
    assert.deepEqual(mismatches, []);
});
