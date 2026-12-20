import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { createSubmoduleFolders } from "./walkDiagramTestHelpers.ts";
import { buildLongTypeScriptText, buildMinimalSourceText, buildMinimalTestText, createRepoWithFiles, executeDebtCommand } from "./debtCommandsTestHelpers.ts";

test("test_find_debt_log_prints_the_path_of_the_json_log_of_the_repo", { timeout: 120000 }, () => {
    const repo = createRepoWithFiles({ "README.md": "clean\n" });
    const run = executeDebtCommand("findDebtLog.ts", [repo]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(basename(run.stdout.trim()), `repo-${basename(repo)}.json`);
    assert.equal(existsSync(run.stdout.trim()), true);
});

test("test_find_debt_log_of_a_folder_inside_a_submodule_prints_the_log_of_the_submodule", { timeout: 120000 }, () => {
    const { superFolder, submoduleFolder } = createSubmoduleFolders();
    const submoduleRun = executeDebtCommand("findDebtLog.ts", [submoduleFolder]);
    assert.equal(submoduleRun.status, 0, submoduleRun.stderr);
    assert.equal(basename(submoduleRun.stdout.trim()), "repo-inner.json");
    const superRun = executeDebtCommand("findDebtLog.ts", [superFolder]);
    assert.equal(basename(superRun.stdout.trim()), `repo-${basename(superFolder)}.json`);
});

test("test_list_debt_items_prints_the_missing_test_of_a_real_repo", { timeout: 120000 }, () => {
    const repo = createRepoWithFiles({ "a.ts": buildMinimalSourceText() });
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    const run = executeDebtCommand("listDebtItems.ts", [logPath]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, `${join(repo, "a.ts")}: missing test\n`);
});

test("test_list_debt_items_prints_the_long_file_of_a_real_repo_with_no_other_debt", { timeout: 120000 }, () => {
    const repo = createRepoWithFiles({ "a.ts": buildLongTypeScriptText(400), "a.test.ts": buildMinimalTestText() });
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    const run = executeDebtCommand("listDebtItems.ts", [logPath]);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, new RegExp(`^${join(repo, "a.ts")}: \\d+ lines, the limit is \\d+\\n$`));
});

test("test_list_debt_items_prints_nothing_for_a_clean_repo", { timeout: 120000 }, () => {
    const repo = createRepoWithFiles({ "README.md": "clean\n" });
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    const run = executeDebtCommand("listDebtItems.ts", [logPath]);
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});

test("test_list_split_files_prints_the_long_file_of_a_real_repo", { timeout: 120000 }, () => {
    const repo = createRepoWithFiles({ "a.ts": buildLongTypeScriptText(400), "a.test.ts": buildMinimalTestText() });
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    const run = executeDebtCommand("listSplitFiles.ts", [logPath]);
    assert.equal(run.stdout, `${join(repo, "a.ts")}\n`);
});

test("test_write_debt_prompts_prints_one_prompt_path_for_a_file_with_debt", { timeout: 120000 }, () => {
    const repo = createRepoWithFiles({ "a.ts": buildMinimalSourceText() });
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    const run = executeDebtCommand("writeDebtPrompts.ts", [repo, logPath]);
    assert.equal(run.status, 0, run.stderr);
    const promptPath = run.stdout.trim();
    assert.equal(promptPath.startsWith(join(repo, ".claude_hooks")), true);
    assert.equal(existsSync(promptPath), true);
});

test("test_write_debt_prompts_prints_nothing_and_writes_nothing_for_a_repo_with_only_a_long_file", { timeout: 120000 }, () => {
    const repo = createRepoWithFiles({ "a.ts": buildLongTypeScriptText(400), "a.test.ts": buildMinimalTestText() });
    const logPath = executeDebtCommand("findDebtLog.ts", [repo]).stdout.trim();
    const run = executeDebtCommand("writeDebtPrompts.ts", [repo, logPath]);
    assert.deepEqual([run.status, run.stdout], [0, ""]);
    assert.equal(existsSync(join(repo, ".claude_hooks")), false);
});
