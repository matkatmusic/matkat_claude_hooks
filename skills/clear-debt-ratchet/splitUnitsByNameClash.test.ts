#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { RenameUnit } from "./renameUnits.ts";
import { splitUnitsByNameClash } from "./splitUnitsByNameClash.ts";

function createUnit(listedPath: string, renames: [string, string][]): RenameUnit {
    return { listedPath, renames: new Map(renames) };
}

function assertNoUnitsGiveNoRenamesAndNoGroups(): void {
    // Split an empty list of units.
    const split = splitUnitsByNameClash([]);
    // There is no clean rename and no group.
    assert.equal(split.cleanRenames.size, 0);
    assert.deepEqual(split.groups, []);
}

function assertUnitsWithDifferentNewNamesAreAllClean(): void {
    // Two units have new names that differ.
    const units = [createUnit("/a", [["/a/old.ts", "/a/new.ts"]]), createUnit("/b", [["/b/old.ts", "/b/other.ts"]])];
    // Split them.
    const split = splitUnitsByNameClash(units);
    // Both renames are clean and there is no group.
    assert.deepEqual([...split.cleanRenames], [["/a/old.ts", "/a/new.ts"], ["/b/old.ts", "/b/other.ts"]]);
    assert.deepEqual(split.groups, []);
}

function assertNewNamesThatDifferOnlyInLetterCaseFormOneGroup(): void {
    // Two units have new names that differ only in letter case.
    const first = createUnit("/a", [["/a/one.ts", "/x/Name.ts"]]);
    const second = createUnit("/b", [["/b/two.ts", "/x/name.ts"]]);
    // Split them.
    const split = splitUnitsByNameClash([first, second]);
    // One group holds both units and the first new name, and no rename is clean.
    assert.equal(split.cleanRenames.size, 0);
    assert.deepEqual(split.groups, [{ newPaths: ["/x/Name.ts"], listedPaths: ["/a", "/b"], units: [first, second] }]);
}

function assertIdenticalNewNamesFromTwoOldPathsFormOneGroup(): void {
    // Two units give two old paths the same new name.
    const first = createUnit("/a", [["/a/one.ts", "/x/name.ts"]]);
    const second = createUnit("/b", [["/b/two.ts", "/x/name.ts"]]);
    // Split them.
    const split = splitUnitsByNameClash([first, second]);
    // The two units are one group.
    assert.equal(split.groups.length, 1);
    assert.deepEqual(split.groups[0].listedPaths, ["/a", "/b"]);
}

function assertSameOldPathInTwoUnitsIsNoClash(): void {
    // Two units hold the same rename of one old path.
    const first = createUnit("/a", [["/a/one.ts", "/x/Name.ts"]]);
    const second = createUnit("/b", [["/a/one.ts", "/x/name.ts"]]);
    // Split them.
    const split = splitUnitsByNameClash([first, second]);
    // One old path is one name, so there is no group.
    assert.deepEqual(split.groups, []);
    assert.equal(split.cleanRenames.size, 1);
}

function assertClashInsideOneUnitGivesAGroupOfOneUnit(): void {
    // One unit gives two old paths new names that differ only in letter case.
    const unit = createUnit("/a", [["/a/one.ts", "/x/Name.ts"], ["/a/two.ts", "/x/name.ts"]]);
    // Split it.
    const split = splitUnitsByNameClash([unit]);
    // The unit is a group of its own.
    assert.deepEqual(split.groups, [{ newPaths: ["/x/Name.ts"], listedPaths: ["/a"], units: [unit] }]);
    assert.equal(split.cleanRenames.size, 0);
}

function assertCleanUnitStaysCleanBesideAClashingGroup(): void {
    // Two units clash and a third unit has its own name.
    const clashingFirst = createUnit("/a", [["/a/one.ts", "/x/Name.ts"]]);
    const clashingSecond = createUnit("/b", [["/b/two.ts", "/x/name.ts"]]);
    const clean = createUnit("/c", [["/c/three.ts", "/c/fresh.ts"]]);
    // Split them.
    const split = splitUnitsByNameClash([clashingFirst, clean, clashingSecond]);
    // Only the third unit is clean, and the group holds the other two.
    assert.deepEqual([...split.cleanRenames], [["/c/three.ts", "/c/fresh.ts"]]);
    assert.deepEqual(split.groups[0].units, [clashingFirst, clashingSecond]);
}

function assertTwoSeparateClashesFormTwoGroups(): void {
    // Two pairs of units clash, and no unit is in both pairs.
    const units = [
        createUnit("/a", [["/a/1.ts", "/x/A.ts"]]),
        createUnit("/b", [["/b/1.ts", "/x/a.ts"]]),
        createUnit("/c", [["/c/1.ts", "/y/B.ts"]]),
        createUnit("/d", [["/d/1.ts", "/y/b.ts"]]),
    ];
    // Split them.
    const split = splitUnitsByNameClash(units);
    // There are two groups of two units.
    assert.deepEqual([split.groups[0].listedPaths, split.groups[1].listedPaths], [["/a", "/b"], ["/c", "/d"]]);
}

function assertClashesLinkedThroughAThirdUnitFormOneGroup(): void {
    // Unit one clashes with unit two, and unit two clashes with unit three on another name.
    const units = [
        createUnit("/a", [["/a/1.ts", "/x/A.ts"]]),
        createUnit("/b", [["/b/1.ts", "/x/a.ts"], ["/b/2.ts", "/y/B.ts"]]),
        createUnit("/c", [["/c/1.ts", "/y/b.ts"]]),
    ];
    // Split them.
    const split = splitUnitsByNameClash(units);
    // One group holds all three units and both new names.
    assert.equal(split.groups.length, 1);
    assert.deepEqual(split.groups[0].listedPaths, ["/a", "/b", "/c"]);
    assert.deepEqual([...split.groups[0].newPaths].sort(), ["/x/A.ts", "/y/B.ts"]);
}

function main(): void {
    test("test_no_units_give_no_renames_and_no_groups", assertNoUnitsGiveNoRenamesAndNoGroups);
    test("test_units_with_different_new_names_are_all_clean", assertUnitsWithDifferentNewNamesAreAllClean);
    test("test_new_names_that_differ_only_in_letter_case_form_one_group", assertNewNamesThatDifferOnlyInLetterCaseFormOneGroup);
    test("test_identical_new_names_from_two_old_paths_form_one_group", assertIdenticalNewNamesFromTwoOldPathsFormOneGroup);
    test("test_same_old_path_in_two_units_is_no_clash", assertSameOldPathInTwoUnitsIsNoClash);
    test("test_clash_inside_one_unit_gives_a_group_of_one_unit", assertClashInsideOneUnitGivesAGroupOfOneUnit);
    test("test_clean_unit_stays_clean_beside_a_clashing_group", assertCleanUnitStaysCleanBesideAClashingGroup);
    test("test_two_separate_clashes_form_two_groups", assertTwoSeparateClashesFormTwoGroups);
    test("test_clashes_linked_through_a_third_unit_form_one_group", assertClashesLinkedThroughAThirdUnitFormOneGroup);
}

if (import.meta.main) {
    main();
}
