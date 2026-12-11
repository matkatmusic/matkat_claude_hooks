import { test } from "node:test";
import { strict as assert } from "node:assert";
import { rmSync } from "node:fs";
import { listLongTestFiles, listTestChunks, listTestFiles } from "./listTestChunks.ts";
import { createImportingRecords, createRepoWithSubmodule } from "./chunkTestHelpers.ts";
import { createRepo, createTestRecord } from "./tempRepoTestHelpers.ts";

test("test_listTestFiles_lists_the_test_files_of_a_submodule", () => {
    // Step: the path of a submodule file starts at the root of the outer repo.
    assert.deepEqual(listTestFiles(createRepoWithSubmodule()), ["a.test.ts", "sub/x.test.ts"]);
});

test("test_listTestFiles_lists_test_and_spec_files_of_git_only", () => {
    // Step: .test.ts and .spec.ts are listed, a source file is not.
    const repoRoot = createRepo({ "a.test.ts": "\n", "mod/b.spec.ts": "\n", "c.ts": "\n" });
    assert.deepEqual(listTestFiles(repoRoot), ["a.test.ts", "mod/b.spec.ts"]);
});

test("test_listTestFiles_skips_a_file_that_is_deleted_but_still_in_git", () => {
    // Step: a deleted file cannot be read, so it is not listed.
    const repoRoot = createRepo({ "a.test.ts": "\n", "b.test.ts": "\n" });
    rmSync(`${repoRoot}/b.test.ts`);
    assert.deepEqual(listTestFiles(repoRoot), ["a.test.ts"]);
});

test("test_listLongTestFiles_lists_a_file_of_151_lines_and_not_one_of_150", () => {
    // Step: only a file above the limit is long.
    const repoRoot = createRepo({ "long.test.ts": "x\n".repeat(151), "full.test.ts": "x\n".repeat(150) });
    assert.deepEqual(listLongTestFiles(repoRoot, ["full.test.ts", "long.test.ts"], 150), ["long.test.ts"]);
});

test("test_listTestChunks_puts_two_files_that_import_one_source_file_in_one_chunk", () => {
    // Step: one agent sees both files and their titles.
    const { repoRoot, records } = createImportingRecords(2);
    assert.deepEqual(listTestChunks(repoRoot, records), [{ files: [{ file: "t1.test.ts", titles: ["test_1"] }, { file: "t2.test.ts", titles: ["test_2"] }] }]);
});

test("test_listTestChunks_splits_five_linked_files_into_chunks_of_3_and_2", () => {
    // Step: no chunk holds more than 4 files, and the sizes are as equal as possible.
    const { repoRoot, records } = createImportingRecords(5);
    const chunks = listTestChunks(repoRoot, records);
    assert.equal(chunks.length, 2);
    assert.deepEqual([chunks[0].files.length, chunks[1].files.length], [3, 2]);
});

test("test_listTestChunks_leaves_out_a_file_with_no_unchecked_test", () => {
    // Step: a file whose tests are all kept, or that has no supported test, has no record.
    const { repoRoot, records } = createImportingRecords(2);
    assert.deepEqual(listTestChunks(repoRoot, [records[0]]), [{ files: [{ file: "t1.test.ts", titles: ["test_1"] }] }]);
});

test("test_listTestChunks_gives_a_file_with_no_relative_import_its_own_chunk", () => {
    // Step: nothing links the two files, so each one forms a chunk.
    const repoRoot = createRepo({ "a.test.ts": "\n", "b.test.ts": "\n" });
    const records = [createTestRecord({ file: "a.test.ts" }), createTestRecord({ file: "b.test.ts" })];
    assert.equal(listTestChunks(repoRoot, records).length, 2);
});

test("test_listTestChunks_gives_no_chunk_for_no_unchecked_test", () => {
    // Step: an empty list starts no agent.
    assert.deepEqual(listTestChunks(createRepo({}), []), []);
});
