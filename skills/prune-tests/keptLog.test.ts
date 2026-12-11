import { test } from "node:test";
import { strict as assert } from "node:assert";
import { filterUncheckedTests, readKeptLog } from "./keptLog.ts";
import { createRepo, createTestRecord } from "./tempRepoTestHelpers.ts";

test("test_readKeptLog_gives_an_empty_list_when_the_log_is_missing", () => {
    // Step: a repo with no kept log has no kept tests.
    assert.deepEqual(readKeptLog(createRepo({})), []);
});

test("test_readKeptLog_reads_the_entries_of_the_log", () => {
    // Step: the entries of the file come back as they are.
    const entry = { test: "test_a", fingerprint: "aaaaaaaaaaaa", reason: "useful" };
    const repoRoot = createRepo({ ".claude/prune-tests-kept.json": JSON.stringify([entry]) });
    assert.deepEqual(readKeptLog(repoRoot), [entry]);
});

test("test_filterUncheckedTests_skips_a_test_with_the_same_title_and_fingerprint", () => {
    // Step: an entry that matches both values removes the test.
    const keptTests = [{ test: "test_a", fingerprint: "aaaaaaaaaaaa", reason: "useful" }];
    assert.deepEqual(filterUncheckedTests([createTestRecord({})], keptTests), []);
});

test("test_filterUncheckedTests_keeps_a_test_whose_fingerprint_changed", () => {
    // Step: the text of the test changed, so it needs a new check.
    const keptTests = [{ test: "test_a", fingerprint: "aaaaaaaaaaaa", reason: "useful" }];
    const changedTest = createTestRecord({ fingerprint: "bbbbbbbbbbbb" });
    assert.deepEqual(filterUncheckedTests([changedTest], keptTests), [changedTest]);
});

test("test_filterUncheckedTests_skips_a_kept_test_that_moved_to_a_different_file", () => {
    // Step: the log holds no file path, so a move does not matter.
    const keptTests = [{ test: "test_a", fingerprint: "aaaaaaaaaaaa", reason: "useful" }];
    const movedTest = createTestRecord({ file: "other/b.test.ts" });
    assert.deepEqual(filterUncheckedTests([movedTest], keptTests), []);
});

test("test_filterUncheckedTests_ignores_an_entry_whose_test_no_longer_exists", () => {
    // Step: an old entry causes no error and removes no other test.
    const keptTests = [{ test: "test_gone", fingerprint: "cccccccccccc", reason: "useful" }];
    const record = createTestRecord({});
    assert.deepEqual(filterUncheckedTests([record], keptTests), [record]);
});
