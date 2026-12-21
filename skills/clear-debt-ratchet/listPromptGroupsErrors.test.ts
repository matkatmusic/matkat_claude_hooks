import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listPromptGroups } from "./listPromptGroups.ts";
import { assertListPromptGroupsThrows, createPromptFolder, parsePromptGroupText, writeFakePrompt, writeFakePrompts } from "./listPromptGroupsTestHelpers.ts";

test("test_a_helper_count_that_is_not_a_whole_number_of_1_or_more_throws", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts"]]);
    for (const badCount of [0, -1, 2.5, "abc", "", "0", "2.5", " 2"])
        assertListPromptGroupsThrows(badCount, "/r", promptPaths);
});

test("test_a_helper_count_as_text_of_a_whole_number_works", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts"], ["/r/b.ts"]]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups("2", "/r", promptPaths)), [[promptPaths[0]], [promptPaths[1]]]);
});

test("test_a_prompt_file_that_does_not_exist_throws", () => {
    assertListPromptGroupsThrows(2, "/r", ["/no/such/prompt.md"]);
});

test("test_a_line_that_is_not_a_file_path_does_not_join_prompt_files", () => {
    const folder = createPromptFolder();
    const notAPathLine = "- each other file that uses a flagged export of this file: find them with rg in the repo";
    const firstPath = writeFakePrompt(folder, "first", ["/r/a.ts"], [notAPathLine]);
    const secondPath = writeFakePrompt(folder, "second", ["/r/b.ts"], [notAPathLine]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(2, "/r", [firstPath, secondPath])), [[firstPath], [secondPath]]);
});

test("test_a_file_listed_after_the_blank_line_does_not_join_prompt_files", () => {
    const folder = createPromptFolder();
    const firstPath = writeFakePrompt(folder, "first", ["/r/a.ts"]);
    const secondPath = writeFakePrompt(folder, "second", ["/r/b.ts"]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(2, "/r", [firstPath, secondPath])), [[firstPath], [secondPath]]);
});
