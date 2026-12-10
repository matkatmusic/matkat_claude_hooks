import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fillTemplate, listHandoffFiles, findNewHandoffFile } from "./chatSwap.ts";

function test_fillTemplate_replaces_two_keys(): void {
    // Scenario: two different keys.  Step: fill "{a} and {b}". Check the text.
    assert.equal(fillTemplate("{a} and {b}", { a: "1", b: "2" }), "1 and 2");
}

function test_fillTemplate_replaces_same_key_twice(): void {
    // Scenario: one key twice.  Step: fill "{a}{a}". Check the text.
    assert.equal(fillTemplate("{a}{a}", { a: "1" }), "11");
}

function test_fillTemplate_throws_on_missing_key(): void {
    // Scenario: the template has a key that fields do not have.  Step: fill "{a}{b}" with only a.
    function fillTemplateWithMissingKey(): void {
        fillTemplate("{a}{b}", { a: "1" });
    }
    assert.throws(fillTemplateWithMissingKey);
}

function test_listHandoffFiles_returns_only_files_of_the_session(): void {
    // Scenario: the folder holds files of two sessions.  Step: list one session. Check its two files, sorted.
    const directory = mkdtempSync(join(tmpdir(), "handoff-"));
    writeFileSync(join(directory, "2026-11-15-1000-abcdef12.json"), "{}");
    writeFileSync(join(directory, "2026-11-15-0900-abcdef12.json"), "{}");
    writeFileSync(join(directory, "2026-11-15-1000-99999999.json"), "{}");
    assert.deepEqual(listHandoffFiles(directory, "abcdef1234567890"), [join(directory, "2026-11-15-0900-abcdef12.json"), join(directory, "2026-11-15-1000-abcdef12.json")]);
}

function test_listHandoffFiles_returns_empty_list_for_missing_folder(): void {
    // Scenario: the folder does not exist.  Step: list the files. Check for an empty list.
    assert.deepEqual(listHandoffFiles(join(tmpdir(), "no-such-handoff-folder"), "abcdef1234567890"), []);
}

function test_findNewHandoffFile_returns_the_new_path(): void {
    // Scenario: one file is new.  Step: compare the two lists. Check that the new path comes back.
    assert.equal(findNewHandoffFile(["/a.json"], ["/a.json", "/b.json"]), "/b.json");
}

function test_findNewHandoffFile_returns_undefined_for_equal_lists(): void {
    // Scenario: no file is new.  Step: compare two equal lists. Check for undefined.
    assert.equal(findNewHandoffFile(["/a.json"], ["/a.json"]), undefined);
}

test("test_fillTemplate_replaces_two_keys", test_fillTemplate_replaces_two_keys);
test("test_fillTemplate_replaces_same_key_twice", test_fillTemplate_replaces_same_key_twice);
test("test_fillTemplate_throws_on_missing_key", test_fillTemplate_throws_on_missing_key);
test("test_listHandoffFiles_returns_only_files_of_the_session", test_listHandoffFiles_returns_only_files_of_the_session);
test("test_listHandoffFiles_returns_empty_list_for_missing_folder", test_listHandoffFiles_returns_empty_list_for_missing_folder);
test("test_findNewHandoffFile_returns_the_new_path", test_findNewHandoffFile_returns_the_new_path);
test("test_findNewHandoffFile_returns_undefined_for_equal_lists", test_findNewHandoffFile_returns_undefined_for_equal_lists);
