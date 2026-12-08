#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

function spawnTmuxHelperScriptInFolder(workingFolder: string, environment: NodeJS.ProcessEnv) {
    return spawnSync("bun", [`${import.meta.dirname}/tmuxHelper.ts`], {
        encoding: "utf8",
        cwd: workingFolder,
        input: JSON.stringify({ prompt: "/tmux-new-helper", cwd: workingFolder, session_title: "t", transcript_path: join(workingFolder, "t.jsonl") }),
        env: environment,
    });
}

function test_assertTmuxNewHelperThrowsOutsideAGitRepository(): void {
    // Step 1: make a folder that is not inside a git repository.
    const plainFolder = mkdtempSync(join(tmpdir(), "tmux-helper-plain-"));
    // Step 2: prove that git fails in that folder.
    const gitCheck = spawnSync("git", ["-C", plainFolder, "rev-parse"], { encoding: "utf8" });
    assert.notEqual(gitCheck.status, 0);
    // Step 3: run the script with a copy of the environment that has no swap or name values.
    const environment: NodeJS.ProcessEnv = { ...process.env, TMUX_PANE: "%999" };
    delete environment.CLAUDE_TMUX_SWAP_PERCENT;
    delete environment.CLAUDE_TMUX_NAME;
    delete environment.CLAUDE_TMUX_WORK_DIRECTORY;
    const scriptResult = spawnTmuxHelperScriptInFolder(plainFolder, environment);
    // Step 4: the script fails and tells the user a git repository is needed.
    assert.notEqual(scriptResult.status, 0);
    assert.match(scriptResult.stderr, /inside a git repository/);
}

function test_assertTmuxNewHelperStartsInTheClaudeTmuxWorkDirectoryNotThePayloadDirectory(): void {
    // Step 1: make a git repository for the payload directory and a plain folder for the work directory.
    const payloadRepository = mkdtempSync(join(tmpdir(), "tmux-helper-payload-"));
    const initResult = spawnSync("git", ["init", payloadRepository], { encoding: "utf8" });
    assert.equal(initResult.status, 0);
    const claudeTmuxWorkDirectory = mkdtempSync(join(tmpdir(), "tmux-helper-work-"));
    // Step 2: run the script with the work directory set, no swap or name values, and no tmux server.
    const emptyTmuxFolder = mkdtempSync(join(tmpdir(), "tmux-helper-socket-"));
    const environment: NodeJS.ProcessEnv = { ...process.env, TMUX_PANE: "%999", TMUX_TMPDIR: emptyTmuxFolder, CLAUDE_TMUX_WORK_DIRECTORY: claudeTmuxWorkDirectory };
    delete environment.TMUX;
    delete environment.CLAUDE_TMUX_SWAP_PERCENT;
    delete environment.CLAUDE_TMUX_NAME;
    const scriptResult = spawnTmuxHelperScriptInFolder(payloadRepository, environment);
    // Step 3: the script checks the plain Claude tmux work directory, so it fails with the git repository error.
    assert.notEqual(scriptResult.status, 0);
    assert.match(scriptResult.stderr, /inside a git repository/);
}

function test_assertTmuxHelperIgnoresTheTmuxSwitchPrompt(): void {
    // Step 1: make a copy of the environment that has no tmux pane.
    const environment: NodeJS.ProcessEnv = { ...process.env };
    delete environment.TMUX_PANE;
    // Step 2: run the script with the /tmux-switch prompt.
    const scriptResult = spawnSync("bun", [`${import.meta.dirname}/tmuxHelper.ts`], {
        encoding: "utf8",
        input: JSON.stringify({ prompt: "/tmux-switch", cwd: join(import.meta.dirname, "..", "..") }),
        env: environment,
    });
    // Step 3: the script exits with code 0 and prints nothing.
    assert.equal(scriptResult.status, 0);
    assert.equal(scriptResult.stdout, "");
}

function main(): void {
    test("test_tmuxNewHelper_throws_outside_a_git_repository", test_assertTmuxNewHelperThrowsOutsideAGitRepository);
    test("test_tmuxNewHelper_starts_in_the_claude_tmux_work_directory_not_the_payload_directory", test_assertTmuxNewHelperStartsInTheClaudeTmuxWorkDirectoryNotThePayloadDirectory);
    test("test_tmux_helper_ignores_the_tmux_switch_prompt", test_assertTmuxHelperIgnoresTheTmuxSwitchPrompt);
}

if (import.meta.main) {
    main();
}
