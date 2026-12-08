import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getWeekStart } from "./weekFileStore.ts";
import { addAll, createProject, createSmallAddition, getTestWeek, listJournalFileNames } from "./weekFileTestHelpers.ts";

function test_getWeekStartReturnsTheMondayBeforeSunday(): void {
    assert.equal(getWeekStart("2026-11-29"), "2026-11-23");
}

function test_getWeekStartReturnsMondayItself(): void {
    assert.equal(getWeekStart("2026-11-30"), "2026-11-30");
}

function test_updateNamesWeekFilesByMonday(): void {
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    assert.deepEqual(listJournalFileNames(projectRoot), [`journal-${getTestWeek()}-1.json`, `journal-${getTestWeek()}-1.mmd`]);
}

test("the week of a Sunday starts on the Monday before", test_getWeekStartReturnsTheMondayBeforeSunday);
test("the week of a Monday starts on that day", test_getWeekStartReturnsMondayItself);
test("week files carry the Monday date and a number", test_updateNamesWeekFilesByMonday);
