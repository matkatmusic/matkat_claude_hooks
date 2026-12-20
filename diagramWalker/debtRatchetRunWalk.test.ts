import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createRepoWithFiles } from "./debtCommandsTestHelpers.ts";
import { buildPythonSourceText, buildPythonTestFileText, executeDebtWalkNext, executeDebtWalkStart } from "./debtWalkTestHelpers.ts";

test("test_a_clean_python_repo_ends_complete_at_once", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles({ "getValue.py": buildPythonSourceText(2), "test_getValue.py": buildPythonTestFileText("getValue") });
    const run = executeDebtWalkStart("cleanWalk", repo);
    assert.match(run.stdout, /end: complete/);
    assert.match(run.stdout, /block: B_EXIT_COMPLETE/);
});

test("test_a_python_repo_with_only_a_long_file_stops_at_the_fix_block_and_names_the_file", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles({ "getValue.py": buildPythonSourceText(70), "test_getValue.py": buildPythonTestFileText("getValue") });
    const run = executeDebtWalkStart("longWalk", repo);
    assert.match(run.stdout, /block: B_FIX_DEBT/);
    assert.match(run.stdout, new RegExp(`${join(repo, "getValue.py")}: \\d+ lines, the limit is \\d+`));
    assert.match(run.stdout, new RegExp(`These are the files to split: ${join(repo, "getValue.py")}`));
});

test("test_a_python_repo_with_only_a_file_name_debt_stops_at_the_fix_block_with_no_long_file_item", { timeout: 300000 }, () => {
    const repo = createRepoWithFiles({ "get_value.py": buildPythonSourceText(70), "test_get_value.py": buildPythonTestFileText("get_value") });
    const run = executeDebtWalkStart("nameWalk", repo);
    assert.match(run.stdout, /block: B_FIX_DEBT/);
    assert.match(run.stdout, /The filename "get_value\.py"/);
    assert.doesNotMatch(run.stdout, /: \d+ lines, the limit is \d+/);
});

test("test_debt_that_stays_after_a_fix_is_stuck_and_the_stop_names_it", { timeout: 600000 }, () => {
    const repo = createRepoWithFiles({ "getValue.py": buildPythonSourceText(70), "test_getValue.py": buildPythonTestFileText("getValue") });
    const firstStop = executeDebtWalkStart("stuckWalk", repo);
    assert.match(firstStop.stdout, /block: B_FIX_DEBT/);
    const retryStop = executeDebtWalkNext("stuckWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(retryStop.stdout, /block: B_FIX_DEBT/);
    const lastStop = executeDebtWalkNext("stuckWalk", "B_FIX_DEBT", firstStop.walkFolder);
    assert.match(lastStop.stdout, /end: stopped/);
    assert.match(lastStop.stdout, /block: B_EXIT_DEBT_IS_STUCK/);
    assert.match(lastStop.stdout, new RegExp(`${join(repo, "getValue.py")}: \\d+ lines, the limit is \\d+`));
});
