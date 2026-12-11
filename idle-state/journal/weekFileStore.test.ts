import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getWeekStart } from "./weekFileStore.ts";
import { addAll, createProject, createSmallAddition, getTestWeek, listJournalFileNames } from "./weekFileTestHelpers.ts";

test("the week of a Sunday starts on the Monday before", () => {
    assert.equal(getWeekStart("2026-11-29"), "2026-11-23");
});

test("the week of a Monday starts on that day", () => {
    assert.equal(getWeekStart("2026-11-30"), "2026-11-30");
});

test("week files carry the Monday date and a number", () => {
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    assert.deepEqual(listJournalFileNames(projectRoot), [`journal-${getTestWeek()}-1.json`, `journal-${getTestWeek()}-1.mmd`]);
});
