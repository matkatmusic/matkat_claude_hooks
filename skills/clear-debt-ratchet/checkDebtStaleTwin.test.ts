// checkDebt.ts shows a stale twinExceptions.json entry, so the job of that file can check its work.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildList, buildRepoFiles, executeCheck, getListPath } from "./checkDebtStaleTwinTestHelpers.ts";

test("test_the_check_prints_a_stale_entry_of_the_exception_list", { timeout: 120000 }, () => {
    const run = executeCheck(buildRepoFiles("getGone"), getListPath());
    assert.match(run.stdout, /Stale twinExceptions\.json entry/, run.stderr);
    assert.equal(run.status, 1, run.stderr);
});

test("test_the_check_prints_nothing_for_a_list_with_no_stale_entry", { timeout: 120000 }, () => {
    const run = executeCheck(buildRepoFiles("getOne"), getListPath());
    assert.equal(run.stdout, "");
    assert.equal(run.status, 0, run.stderr);
});

test("test_a_json_file_of_another_name_gets_no_stale_entry_message", { timeout: 120000 }, () => {
    const files = { ...buildRepoFiles("getGone"), "other.json": buildList("getGone") };
    const run = executeCheck(files, "other.json");
    assert.doesNotMatch(run.stdout, /Stale twinExceptions/, run.stderr);
    assert.equal(run.status, 0, run.stderr);
});
