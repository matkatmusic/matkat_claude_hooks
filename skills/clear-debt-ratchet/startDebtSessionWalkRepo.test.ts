#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildLaunchCall, createRecordingSteps, listCallNames } from "./startDebtSessionTestHelpers.ts";

test("test_launchDebtSession_opens_no_session_when_the_walk_refuses_the_repo", () => {
    const recording = createRecordingSteps({ walkRepoError: "Commit these files first" });
    assert.throws(buildLaunchCall(2, recording), /Commit these files first/);
    assert.deepEqual(listCallNames(recording.calls), ["findGitRoot"]);
});
