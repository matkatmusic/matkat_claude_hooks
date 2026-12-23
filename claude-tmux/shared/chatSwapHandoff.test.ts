import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fillTemplate, listHandoffFiles, findNewHandoffFile } from "./chatSwap.ts";

test("test_fillTemplate_replaces_two_keys", () => {
    // Scenario: two different keys.  Step: fill "{a} and {b}". Check the text.
    assert.equal(fillTemplate("{a} and {b}", { a: "1", b: "2" }), "1 and 2");
});

test("test_fillTemplate_replaces_same_key_twice", () => {
    // Scenario: one key twice.  Step: fill "{a}{a}". Check the text.
    assert.equal(fillTemplate("{a}{a}", { a: "1" }), "11");
});

test("test_fillTemplate_throws_on_missing_key", () => {
    // Scenario: the template has a key that fields do not have.  Step: fill "{a}{b}" with only a.
    function fillTemplateWithMissingKey(): void {
        fillTemplate("{a}{b}", { a: "1" });
    }
    assert.throws(fillTemplateWithMissingKey);
});

test("test_fillTemplate_does_not_fill_a_placeholder_that_a_value_holds", () => {
    // The value of a holds the name of another key.
    assert.equal(fillTemplate("{a} and {b}", { a: "{b}", b: "2" }), "{b} and 2");
});

test("test_fillTemplate_keeps_a_value_that_holds_its_own_placeholder", () => {
    assert.equal(fillTemplate("{a}", { a: "x {a} x" }), "x {a} x");
});

test("test_fillTemplate_keeps_dollar_signs_of_a_value", () => {
    // A source line can hold the text that replaceAll reads as the match.
    assert.equal(fillTemplate("{a}", { a: "cost $& and $1" }), "cost $& and $1");
});

test("test_listHandoffFiles_returns_only_files_of_the_session", () => {
    // Scenario: the folder holds files of two sessions.  Step: list one session. Check its two files, sorted.
    const directory = mkdtempSync(join(tmpdir(), "handoff-"));
    writeFileSync(join(directory, "2026-11-15-1000-abcdef12.json"), "{}");
    writeFileSync(join(directory, "2026-11-15-0900-abcdef12.json"), "{}");
    writeFileSync(join(directory, "2026-11-15-1000-99999999.json"), "{}");
    assert.deepEqual(listHandoffFiles(directory, "abcdef1234567890"), [join(directory, "2026-11-15-0900-abcdef12.json"), join(directory, "2026-11-15-1000-abcdef12.json")]);
});

test("test_listHandoffFiles_returns_empty_list_for_missing_folder", () => {
    // Scenario: the folder does not exist.  Step: list the files. Check for an empty list.
    assert.deepEqual(listHandoffFiles(join(tmpdir(), "no-such-handoff-folder"), "abcdef1234567890"), []);
});

test("test_findNewHandoffFile_returns_the_new_path", () => {
    // Scenario: one file is new.  Step: compare the two lists. Check that the new path comes back.
    assert.equal(findNewHandoffFile(["/a.json"], ["/a.json", "/b.json"]), "/b.json");
});

test("test_findNewHandoffFile_returns_undefined_for_equal_lists", () => {
    // Scenario: no file is new.  Step: compare two equal lists. Check for undefined.
    assert.equal(findNewHandoffFile(["/a.json"], ["/a.json"]), undefined);
});
