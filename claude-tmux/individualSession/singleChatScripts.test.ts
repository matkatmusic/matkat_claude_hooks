import { test, type TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerCleanupAfterTest, spawnScriptWithBun } from "./singleChatScriptsHelpers.ts";

function assertStartClaudeTmuxThrowsWithoutAName(): void {
    // Scenario: claude-tmux starts with no arguments.  Step 1: run startClaudeTmux.ts with no arguments.
    const result = spawnScriptWithBun("startClaudeTmux.ts", [], import.meta.dirname);
    // Step 2: check that it fails and the error says a name is needed.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /claude-tmux needs --name/);
}

function assertStartClaudeTmuxThrowsOutsideAGitRepository(): void {
    // Scenario: claude-tmux starts outside a git repository.  Step 1: make a temporary folder with no git.
    const plainFolder = mkdtempSync(join(tmpdir(), "claude-tmux-plain-"));
    // Step 2: check that git fails in that folder, so the test proves what it claims.
    const gitResult = spawnSync("git", ["-C", plainFolder, "rev-parse"], { encoding: "utf8" });
    assert.notEqual(gitResult.status, 0);
    // Step 3: run startClaudeTmux.ts with a name in that folder.
    const result = spawnScriptWithBun("startClaudeTmux.ts", ["--name", "t"], plainFolder);
    // Step 4: check that it fails and the error says the start must be inside a git repository.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must start inside a git repository/);
}

function assertStartClaudeTmuxThrowsForABadSwapPercentBeforeItStartsAnything(): void {
    // Scenario: a bad CLAUDE_TMUX_SWAP_PERCENT must fail before the git check.  Step 1: make a temporary folder with no git.
    const plainFolder = mkdtempSync(join(tmpdir(), "claude-tmux-plain-"));
    // Step 2: run startClaudeTmux.ts with a name and CLAUDE_TMUX_SWAP_PERCENT set to "abc".
    const result = spawnSync("bun", [`${import.meta.dirname}/startClaudeTmux.ts`, "--name", "t"], { encoding: "utf8", cwd: plainFolder, env: { ...process.env, BUN_JSC_useTailCalls: "0", CLAUDE_TMUX_SWAP_PERCENT: "abc" } });
    // Step 3: check that it fails and the error names CLAUDE_TMUX_SWAP_PERCENT.
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /CLAUDE_TMUX_SWAP_PERCENT/);
}

// weak test (4): same as test_startClaudeTmux_writes_no_settings_file_when_the_session_name_is_taken

function assertStartClaudeTmuxWritesNoSettingsFileWhenTheSessionNameIsTaken(t: TestContext): void {
    // Scenario: a taken session name must not write the settings file.  Step 1: start tmux session claude-tmux-nowrite-PID.
    const sessionName = `claude-tmux-nowrite-${process.pid}`;
    const newSessionResult = spawnSync("tmux", ["new-session", "-d", "-s", sessionName, "sleep", "60"], { encoding: "utf8" });
    assert.equal(newSessionResult.status, 0);
    // Step 1b: kill that session when the test ends.
    registerCleanupAfterTest(t, `=${sessionName}`, []);
    // Step 2: make a new temporary folder and run git init in it.
    const gitFolder = mkdtempSync(join(tmpdir(), "claude-tmux-git-"));
    const gitInitResult = spawnSync("git", ["init"], { encoding: "utf8", cwd: gitFolder });
    assert.equal(gitInitResult.status, 0);
    // Step 3: run startClaudeTmux.ts with the same name in that folder. Check that it fails.
    const result = spawnScriptWithBun("startClaudeTmux.ts", ["--name", sessionName], gitFolder);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /already exists/);
    // Step 4: check that the project has no settings file.
    assert.equal(existsSync(join(gitFolder, ".claude", "settings.json")), false);
}

test("test_startClaudeTmux_throws_without_a_name", assertStartClaudeTmuxThrowsWithoutAName);
test("test_startClaudeTmux_throws_outside_a_git_repository", assertStartClaudeTmuxThrowsOutsideAGitRepository);
test("test_startClaudeTmux_throws_for_a_bad_swap_percent_before_it_starts_anything", assertStartClaudeTmuxThrowsForABadSwapPercentBeforeItStartsAnything);
test("test_startClaudeTmux_writes_no_settings_file_when_the_session_name_is_taken", assertStartClaudeTmuxWritesNoSettingsFileWhenTheSessionNameIsTaken);
