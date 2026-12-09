// Failing test files that are linked by a shared file form one group. A group is cut into chunks of at most 4 test files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { listChunkSizes, listTestRepairGroups, type TestRepairChunk } from "./listTestRepairGroups.ts";

function createFolder(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/test groups-`));
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${folder}/${name}`, text);
    return folder;
}

function createSharedFolder(testFileCount: number): string {
    const files: Record<string, string> = { "shared.ts": "\n" };
    for (let index = 1; index <= testFileCount; index++)
        files[`t${String(index).padStart(2, "0")}.test.ts`] = 'import "./shared.ts";\n';
    return createFolder(files);
}

function listFailingTests(folder: string, ...names: string[]): { file: string; name: string }[] {
    const failingTests: { file: string; name: string }[] = [];
    for (const name of names)
        failingTests.push({ file: `${folder}/${name}.test.ts`, name });
    return failingTests;
}

function listJobCounts(chunks: TestRepairChunk[]): number[] {
    const jobCounts: number[] = [];
    for (const chunk of chunks)
        jobCounts.push(chunk.jobs.length);
    return jobCounts;
}

function assertChunkSizesAreEqualAndNeverAboveFour(): void {
    // Number of agents = ceil(N / 4). The sizes differ by 1 at most, the larger chunks first.
    assert.deepEqual(listChunkSizes(1), [1]);
    assert.deepEqual(listChunkSizes(4), [4]);
    assert.deepEqual(listChunkSizes(5), [3, 2]);
    assert.deepEqual(listChunkSizes(8), [4, 4]);
    assert.deepEqual(listChunkSizes(9), [3, 3, 3]);
    assert.deepEqual(listChunkSizes(13), [4, 3, 3, 3]);
    assert.deepEqual(listChunkSizes(30), [4, 4, 4, 4, 4, 4, 3, 3]);
}

function assertThirteenTestFilesThatShareOneImportAreOneGroupOfFourChunks(): void {
    // Regression: 13 test files import shared.ts, so one group of 4 agents with 4, 3, 3 and 3 test files.
    const folder = createSharedFolder(13);
    const names = [];
    for (let index = 1; index <= 13; index++)
        names.push(`t${String(index).padStart(2, "0")}`);
    const groups = listTestRepairGroups(listFailingTests(folder, ...names));
    assert.equal(groups.length, 1);
    assert.deepEqual(listJobCounts(groups[0]), [4, 3, 3, 3]);
    // stable order: the first chunk holds the first four files
    assert.equal(groups[0][0].jobs[0].sourcePath, `${folder}/t01.test.ts`);
    assert.equal(groups[0][1].jobs[0].sourcePath, `${folder}/t05.test.ts`);
}

function assertALinkThroughAThirdFileMakesOneGroup(): void {
    // a and b share s1, b and c share s2: one group of 3.
    const folder = createFolder({ "a.test.ts": 'import "./s1.ts";\n', "b.test.ts": 'import "./s1.ts";\nimport "./s2.ts";\n', "c.test.ts": 'import "./s2.ts";\n', "s1.ts": "\n", "s2.ts": "\n" });
    const groups = listTestRepairGroups(listFailingTests(folder, "c", "a", "b"));
    assert.equal(groups.length, 1);
    assert.deepEqual(listJobCounts(groups[0]), [3]);
}

function assertTestFilesWithNoSharedFileAreGroupsOfOne(): void {
    const folder = createFolder({ "a.test.ts": 'import "./a.ts";\n', "b.test.ts": 'import "./b.ts";\n', "a.ts": "\n", "b.ts": "\n" });
    const groups = listTestRepairGroups(listFailingTests(folder, "a", "b"));
    assert.equal(groups.length, 2);
    assert.deepEqual([listJobCounts(groups[0]), listJobCounts(groups[1])], [[1], [1]]);
}

function assertTheFileListOfAChunkIsTheUnionOfItsJobs(): void {
    const folder = createFolder({ "a.test.ts": 'import "./shared.ts";\n', "b.test.ts": 'import "./shared.ts";\n', "shared.ts": "\n" });
    const chunk = listTestRepairGroups(listFailingTests(folder, "a", "b"))[0][0];
    // shared.ts is in the list one time
    assert.deepEqual(chunk.fileSet, [`${folder}/a.test.ts`, `${folder}/shared.ts`, `${folder}/b.test.ts`]);
}

function assertTwoFailingTestsOfOneFileStayInOneJobOfTheChunk(): void {
    const folder = createFolder({ "a.test.ts": "\n" });
    const failingTests = [{ file: `${folder}/a.test.ts`, name: "one" }, { file: `${folder}/a.test.ts`, name: "two" }];
    const chunk = listTestRepairGroups(failingTests)[0][0];
    assert.deepEqual(chunk.jobs[0].testNames, ["one", "two"]);
}

function assertARelativePathThrows(): void {
    assert.throws(listTestRepairGroups.bind(null, [{ file: "a.test.ts", name: "one" }]), /not absolute/);
}

function main(): void {
    test("test_chunk_sizes_are_equal_and_never_above_four", assertChunkSizesAreEqualAndNeverAboveFour);
    test("test_thirteen_test_files_that_share_one_import_are_one_group_of_four_chunks", assertThirteenTestFilesThatShareOneImportAreOneGroupOfFourChunks);
    test("test_a_link_through_a_third_file_makes_one_group", assertALinkThroughAThirdFileMakesOneGroup);
    test("test_test_files_with_no_shared_file_are_groups_of_one", assertTestFilesWithNoSharedFileAreGroupsOfOne);
    test("test_the_file_list_of_a_chunk_is_the_union_of_its_jobs", assertTheFileListOfAChunkIsTheUnionOfItsJobs);
    test("test_two_failing_tests_of_one_file_stay_in_one_job_of_the_chunk", assertTwoFailingTestsOfOneFileStayInOneJobOfTheChunk);
    test("test_a_relative_path_throws", assertARelativePathThrows);
}

if (import.meta.main) {
    main();
}
