// A unit is a listed file and its test files. Units with one new name form a group.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listRenameUnits, type RenameUnit } from "./renameUnits.ts";
import { splitUnitsByNameClash } from "./splitUnitsByNameClash.ts";
import { createRepo, getSourceText } from "./renameDebtTestHelper.ts";

function listPaths(repo: string, ...names: string[]): string[] {
    const paths: string[] = [];
    for (const name of names)
        paths.push(`${repo}/${name}`);
    return paths;
}

function createUnit(listedPath: string, oldPath: string, newPath: string): RenameUnit {
    return { listedPath, renames: new Map([[oldPath, newPath]]) };
}

function assertTwoFilesWithTheSameNewNameFormOneGroup(): void {
    // Scenario: a_b.ts and a-b.ts both become aB.ts. c-d.ts has a name of its own.
    const repo = createRepo({ "a_b.ts": getSourceText(), "a-b.ts": getSourceText(), "c-d.ts": getSourceText() });
    const { cleanRenames, groups } = splitUnitsByNameClash(listRenameUnits(listPaths(repo, "a_b.ts", "a-b.ts", "c-d.ts")));
    assert.deepEqual([...cleanRenames], [[`${repo}/c-d.ts`, `${repo}/cD.ts`]]);
    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0].listedPaths, listPaths(repo, "a_b.ts", "a-b.ts"));
    assert.deepEqual(groups[0].newPaths, [`${repo}/aB.ts`]);
}
test("test_two_files_with_the_same_new_name_form_one_group", assertTwoFilesWithTheSameNewNameFormOneGroup);

function assertThreeFilesWithTheSameNewNameFormOneGroup(): void {
    const repo = createRepo({ "a_b.ts": getSourceText(), "a-b.ts": getSourceText(), "a b.ts": getSourceText() });
    const { cleanRenames, groups } = splitUnitsByNameClash(listRenameUnits(listPaths(repo, "a_b.ts", "a-b.ts", "a b.ts")));
    assert.equal(cleanRenames.size, 0);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].listedPaths.length, 3);
}
test("test_three_files_with_the_same_new_name_form_one_group", assertThreeFilesWithTheSameNewNameFormOneGroup);

function assertNamesThatDifferOnlyInLetterCaseClash(): void {
    // Scenario: macOS ignores letter case, so aB.ts and AB.ts are one name.
    const units = [createUnit("/r/x.ts", "/r/x.ts", "/r/aB.ts"), createUnit("/r/y.ts", "/r/y.ts", "/r/AB.ts")];
    const { groups } = splitUnitsByNameClash(units);
    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0].listedPaths, ["/r/x.ts", "/r/y.ts"]);
}
test("test_names_that_differ_only_in_letter_case_clash", assertNamesThatDifferOnlyInLetterCaseClash);

function assertSourceAndItsTestFileFormOneUnit(): void {
    // Scenario: the log lists a_b.ts and a_b.test.ts. The test file belongs to the source file.
    const repo = createRepo({ "a_b.ts": getSourceText(), "a_b.test.ts": getSourceText() });
    const units = listRenameUnits(listPaths(repo, "a_b.ts", "a_b.test.ts"));
    assert.equal(units.length, 1);
    assert.deepEqual([...units[0].renames.keys()], listPaths(repo, "a_b.ts", "a_b.test.ts"));
}
test("test_a_source_and_its_test_file_form_one_unit", assertSourceAndItsTestFileFormOneUnit);

function assertTwoSourcesWithTestsFormOneGroupOfTwoUnits(): void {
    // Scenario: both pairs clash. The group names the two sources, and the test files follow them.
    const files = { "a_b.ts": getSourceText(), "a_b.test.ts": getSourceText(), "a-b.ts": getSourceText(), "a-b.test.ts": getSourceText() };
    const repo = createRepo(files);
    const { groups } = splitUnitsByNameClash(listRenameUnits(listPaths(repo, "a_b.ts", "a_b.test.ts", "a-b.ts", "a-b.test.ts")));
    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0].listedPaths, listPaths(repo, "a_b.ts", "a-b.ts"));
}
test("test_two_sources_with_tests_form_one_group_of_two_units", assertTwoSourcesWithTestsFormOneGroupOfTwoUnits);

function assertFilesInDifferentFoldersDoNotClash(): void {
    const repo = createRepo({ "one/a_b.ts": getSourceText(), "two/a-b.ts": getSourceText() });
    const { cleanRenames, groups } = splitUnitsByNameClash(listRenameUnits(listPaths(repo, "one/a_b.ts", "two/a-b.ts")));
    assert.equal(cleanRenames.size, 2);
    assert.equal(groups.length, 0);
}
test("test_files_in_different_folders_do_not_clash", assertFilesInDifferentFoldersDoNotClash);

function assertChainedClashesFormOneGroup(): void {
    // Scenario: unit 1 clashes with unit 2 on one file, unit 2 clashes with unit 3 on another file.
    const first = { listedPath: "/r/a.ts", renames: new Map([["/r/a.ts", "/r/x.ts"]]) };
    const second = { listedPath: "/r/b.ts", renames: new Map([["/r/b.ts", "/r/x.ts"], ["/r/b.test.ts", "/r/y.ts"]]) };
    const third = createUnit("/r/c.ts", "/r/c.ts", "/r/y.ts");
    const { groups } = splitUnitsByNameClash([first, second, third]);
    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0].listedPaths, ["/r/a.ts", "/r/b.ts", "/r/c.ts"]);
}
test("test_chained_clashes_form_one_group", assertChainedClashesFormOneGroup);
