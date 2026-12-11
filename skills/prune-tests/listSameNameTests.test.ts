import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listSameNameTests } from "./listSameNameTests.ts";
import { createRepo, createTestRecord } from "./tempRepoTestHelpers.ts";
import { createOneTestFileText, executeSameNameCommand } from "./sameNameTestHelpers.ts";

test("test_listSameNameTests_gives_an_empty_list_when_no_title_repeats", () => {
    // Step: two different titles are both unique.
    const tests = [createTestRecord({}), createTestRecord({ file: "b.test.ts", title: "test_b" })];
    assert.deepEqual(listSameNameTests(tests), []);
});

test("test_listSameNameTests_tracks_the_second_of_two_equal_titles_and_not_the_first", () => {
    // Step: the title is new at the first file and a repeat at the second file.
    const second = createTestRecord({ file: "b.test.ts" });
    assert.deepEqual(listSameNameTests([createTestRecord({}), second]), [second]);
});

test("test_listSameNameTests_tracks_two_of_three_equal_titles", () => {
    // Step: each repeat after the first one is tracked.
    const second = createTestRecord({ file: "b.test.ts" });
    const third = createTestRecord({ file: "c.test.ts" });
    assert.deepEqual(listSameNameTests([createTestRecord({}), second, third]), [second, third]);
});

test("test_listSameNameTests_command_marks_exact_copies_and_names_that_need_a_change", () => {
    // Step: b has the same text as a. c has the same title and different text.
    const repoRoot = createRepo({ "a.test.ts": createOneTestFileText("1"), "b.test.ts": createOneTestFileText("1"), "c.test.ts": createOneTestFileText("2") });
    const run = executeSameNameCommand(repoRoot);
    assert.equal(run.status, 0);
    assert.equal(run.stdout, "b.test.ts:4 | test_a | exact copy\nc.test.ts:4 | test_a | needs a new name\n2 tests share a name\n");
});

// Obsolete: the command now prints these tests.
// test("test_listSameNameTests_command_does_not_see_a_title_that_repeats_in_one_file", () => {
//     // Step: listTestsInFile puts both calls in unsupported, so the check never gets them.
//     const repoRoot = createRepo({ "a.test.ts": `${createOneTestFileText("1")}test("test_a", assertA);\n` });
//     assert.equal(executeSameNameCommand(repoRoot).stdout, "0 tests share a name\n");
// });

test("test_listSameNameTests_command_prints_and_counts_a_title_that_repeats_in_one_file", () => {
    // Step: both calls are unsupported, so each one gets a line.
    const repoRoot = createRepo({ "a.test.ts": `${createOneTestFileText("1")}test("test_a", assertA);\n` });
    assert.equal(executeSameNameCommand(repoRoot).stdout, "a.test.ts:4 | needs a new name (two times in this file)\na.test.ts:5 | needs a new name (two times in this file)\n2 tests share a name\n");
});
