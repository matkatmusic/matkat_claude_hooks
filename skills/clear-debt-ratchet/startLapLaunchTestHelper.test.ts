// The startLapLaunch fixtures build settings and a debt repo.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { createDebtRepo, createSettings } from "./startLapLaunchTestHelper.ts";

// function assertSettingsKeepTheRepoRoot(): void {
//     // Make settings for a repo root.
//     const settings = createSettings("/some/repo");
//     // The repo root is the one given.
//     assert.equal(settings.repoRoot, "/some/repo");
// }

// function assertSettingsPutTheLogInsideTheRepoRoot(): void {
//     // Make settings for a repo root.
//     const settings = createSettings("/some/repo");
//     // The log path is the log file inside the repo root.
//     assert.equal(settings.logPath, "/some/repo/log.json");
// }

// function assertSettingsUseTheFixedLimits(): void {
//     // Make settings for an empty repo root text.
//     const settings = createSettings("");
//     // The limits are the fixed numbers.
//     assert.deepEqual([settings.maxHelpers, settings.filesPerAgent, settings.maxFileLines], [2, 1, 100]);
// }

// function assertDebtRepoHoldsTheSourceFile(): void {
//     // Make a debt repo.
//     const { repo } = createDebtRepo();
//     // The source file holds an empty export.
//     assert.equal(readFileSync(`${repo}/a.ts`, "utf8"), "export {};\n");
// }

// function assertDebtRepoWritesTheLogFile(): void {
//     // Make a debt repo.
//     const { repo, log } = createDebtRepo();
//     // The log file holds the returned log.
//     assert.deepEqual(JSON.parse(readFileSync(`${repo}/log.json`, "utf8")), log);
// }

// function assertDebtRepoLogCountsOneFileWithOneDebt(): void {
//     // Make a debt repo.
//     const { log } = createDebtRepo();
//     // The log names one file with a debt of one.
//     assert.deepEqual([log.files, log.total], [{ "a.ts": 1 }, 1]);
// }

// function assertDebtRepoIsAGitRepo(): void {
//     // Make a debt repo.
//     const { repo } = createDebtRepo();
//     // The repo has a git folder.
//     assert.equal(existsSync(`${repo}/.git`), true);
// }

// function main(): void {
//     test("test_settings_keep_the_repo_root", assertSettingsKeepTheRepoRoot);
//     test("test_settings_put_the_log_inside_the_repo_root", assertSettingsPutTheLogInsideTheRepoRoot);
//     test("test_settings_use_the_fixed_limits", assertSettingsUseTheFixedLimits);
//     test("test_debt_repo_holds_the_source_file", assertDebtRepoHoldsTheSourceFile);
//     test("test_debt_repo_writes_the_log_file", assertDebtRepoWritesTheLogFile);
//     test("test_debt_repo_log_counts_one_file_with_one_debt", assertDebtRepoLogCountsOneFileWithOneDebt);
//     test("test_debt_repo_is_a_git_repo", assertDebtRepoIsAGitRepo);
// }

// if (import.meta.main) {
//     main();
// }
