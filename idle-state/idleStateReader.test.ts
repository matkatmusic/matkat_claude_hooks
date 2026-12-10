#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildStateContext, findIdleStateFolder } from "./idleStateReader.ts";

function getWindowMs(): number {
    return 86400000;
}

function setModifiedTimeHoursAgo(path: string, nowMs: number, hoursAgo: number): void {
    const modifiedSeconds = (nowMs - hoursAgo * 60 * 60 * 1000) / 1000;
    utimesSync(path, modifiedSeconds, modifiedSeconds);
}

function createFolderWithRecentAndOldFiles(nowMs: number): { folder: string; recent: string; old: string } {
    const folder = mkdtempSync(`${tmpdir()}/idle-state-`);
    const recent = `${folder}/recent.json`;
    const old = `${folder}/old.json`;
    writeFileSync(recent, "recent-secret-text");
    writeFileSync(old, "old-secret-text");
    writeFileSync(`${folder}/.gitignore`, "ignored-secret-text");
    setModifiedTimeHoursAgo(recent, nowMs, 1);
    setModifiedTimeHoursAgo(old, nowMs, 30);
    return { folder, recent, old };
}

function createPromptProject(): { repo: string; stateDir: string; sessionId: string; transcriptPath: string; stateFilePath: string } {
    const repo = mkdtempSync(`${tmpdir()}/idle-state-prompt-`);
    const stateDir = mkdtempSync(`${tmpdir()}/idle-state-reader-state-`);
    mkdirSync(`${repo}/.git`);
    mkdirSync(`${repo}/.idleState`);
    const stateFilePath = `${repo}/.idleState/recent.json`;
    writeFileSync(stateFilePath, "{}");
    const randomNumber = Math.random();
    const randomText = randomNumber.toString(36);
    const randomSuffix = randomText.slice(2);
    const sessionId = `session-abc-${Date.now()}-${randomSuffix}`;
    return { repo, stateDir, sessionId, transcriptPath: `${repo}/${sessionId}.jsonl`, stateFilePath };
}

function executeReader(project: { repo: string; stateDir: string; transcriptPath: string }, prompt: string): string {
    const result = spawnSync("bun", [new URL("./idleStateReader.ts", import.meta.url).pathname], {
        input: JSON.stringify({
            prompt,
            cwd: project.repo,
            transcript_path: project.transcriptPath,
            settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: project.stateDir, CLAUDE_HOOKS_IDLE_STATE_WINDOW_MS: String(getWindowMs()) },
        }),
        encoding: "utf8",
    });
    assert.equal(result.status, 0);
    return result.stdout;
}

function readSavedFiles(project: { stateDir: string; sessionId: string }): string[] {
    const statePath = `${project.stateDir}/${project.sessionId}.json`;
    const savedFiles = JSON.parse(readFileSync(statePath, "utf8")).idleStateFiles;
    rmSync(project.stateDir, { recursive: true, force: true });
    return savedFiles;
}

function test_assert_a_subfolder_of_the_repo_finds_the_idleState_folder_at_the_repo_root(): void {
    const repo = mkdtempSync(`${tmpdir()}/idle-state-repo-`);
    mkdirSync(`${repo}/.git`);
    mkdirSync(`${repo}/.idleState`);
    mkdirSync(`${repo}/src/deep`, { recursive: true });
    assert.equal(findIdleStateFolder(`${repo}/src/deep`), `${repo}/.idleState`);
}

function test_assert_the_search_stops_at_the_repo_root_and_ignores_folders_above_it(): void {
    const outer = mkdtempSync(`${tmpdir()}/idle-state-outer-`);
    mkdirSync(`${outer}/.idleState`);
    mkdirSync(`${outer}/repo/.git`, { recursive: true });
    mkdirSync(`${outer}/repo/src`);
    assert.equal(findIdleStateFolder(`${outer}/repo/src`), `${outer}/repo/src/.idleState`);
}

function test_assert_lists_only_state_files_from_the_last_24_hours_without_their_contents(): void {
    const nowMs = Date.now();
    const { folder, recent, old } = createFolderWithRecentAndOldFiles(nowMs);
    const result = buildStateContext(folder, nowMs, getWindowMs());
    assert.ok(result.includes(recent));
    assert.ok(!result.includes("recent-secret-text"));
    assert.ok(!result.includes(old));
    assert.ok(!result.includes("old-secret-text"));
    assert.ok(!result.includes("ignored-secret-text"));
}

function test_assert_skips_a_recent_merged_file_and_keeps_a_recent_normal_file(): void {
    const folder = mkdtempSync(`${tmpdir()}/idle-state-`);
    const merged = `${folder}/2026-10-19-2200-merged.json`;
    const normal = `${folder}/2026-10-19-2200.json`;
    writeFileSync(merged, "{}");
    writeFileSync(normal, "{}");
    const result = buildStateContext(folder, Date.now(), getWindowMs());
    assert.ok(!result.includes(merged));
    assert.ok(result.includes(normal));
}

function test_assert_missing_folder_gives_empty_text(): void {
    assert.equal(buildStateContext("/tmp/idle-state-missing-folder", Date.now(), getWindowMs()), "");
}

function test_assert_the_first_plain_prompt_prints_the_state_file_and_saves_its_path(): void {
    const project = createPromptProject();
    const output = executeReader(project, "hello there");
    assert.ok(output.includes(project.stateFilePath));
    assert.deepEqual(readSavedFiles(project), [project.stateFilePath]);
}

function test_assert_a_catch_up_prompt_prints_nothing_and_saves_an_empty_list(): void {
    const project = createPromptProject();
    assert.equal(executeReader(project, "/catch-up"), "");
    assert.deepEqual(readSavedFiles(project), []);
}

function test_assert_the_plugin_named_catch_up_prompt_with_arguments_prints_nothing_and_saves_an_empty_list(): void {
    const project = createPromptProject();
    assert.equal(executeReader(project, "/matkat-hooks:catch-up now"), "");
    assert.deepEqual(readSavedFiles(project), []);
}

function test_assert_the_second_prompt_prints_nothing_and_keeps_the_saved_paths(): void {
    const project = createPromptProject();
    executeReader(project, "hello there");
    assert.equal(executeReader(project, "and another thing"), "");
    assert.deepEqual(readSavedFiles(project), [project.stateFilePath]);
}

function main(): void {
    test("a subfolder of the repo finds the .idleState folder at the repo root", test_assert_a_subfolder_of_the_repo_finds_the_idleState_folder_at_the_repo_root);
    test("the search stops at the repo root and ignores folders above it", test_assert_the_search_stops_at_the_repo_root_and_ignores_folders_above_it);
    test("lists only state files from the last 24 hours, without their contents", test_assert_lists_only_state_files_from_the_last_24_hours_without_their_contents);
    test("skips a recent merged file and keeps a recent normal file", test_assert_skips_a_recent_merged_file_and_keeps_a_recent_normal_file);
    test("missing folder gives empty text", test_assert_missing_folder_gives_empty_text);
    test("the first plain prompt prints the state file and saves its path", test_assert_the_first_plain_prompt_prints_the_state_file_and_saves_its_path);
    test("a catch-up prompt prints nothing and saves an empty list", test_assert_a_catch_up_prompt_prints_nothing_and_saves_an_empty_list);
    test("the plugin-named catch-up prompt with arguments prints nothing and saves an empty list", test_assert_the_plugin_named_catch_up_prompt_with_arguments_prints_nothing_and_saves_an_empty_list);
    test("the second prompt prints nothing and keeps the saved paths", test_assert_the_second_prompt_prints_nothing_and_keeps_the_saved_paths);
}

if (import.meta.main) {
    main();
}
