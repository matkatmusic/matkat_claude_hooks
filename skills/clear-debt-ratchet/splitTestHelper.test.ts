#!/usr/bin/env bun
// The split fixtures build functions of a given length and a repo with tracked files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { createSplitRepo, formatFunction } from "./splitTestHelper.ts";

function assertAFunctionHasTheAskedLineCount(): void {
    assert.equal(formatFunction("getOne", 6).split("\n").length, 6);
}

function assertTheRepoTracksTheFilesAndATsconfig(): void {
    const repo = createSplitRepo({ "a.ts": "export {};\n" });
    const tracked = spawnSync("git", ["ls-files"], { cwd: repo, encoding: "utf8" }).stdout;
    assert.equal(tracked, "a.ts\ntsconfig.json\n");
}

function main(): void {
    test("test_a_function_has_the_asked_line_count", assertAFunctionHasTheAskedLineCount);
    test("test_the_repo_tracks_the_files_and_a_tsconfig", assertTheRepoTracksTheFilesAndATsconfig);
}

if (import.meta.main) {
    main();
}
