import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listPromptGroups, readEditedFilePaths } from "./listPromptGroups.ts";
import { createPromptFolder, listPromptCountsOfGroups, parsePromptGroupText, writeFakePrompt, writeFakePrompts } from "./listPromptGroupsTestHelpers.ts";
import { listTestFileMessages } from "./debtPhases.ts";
import { formatTestHelperLines } from "./formatTestHelperLine.ts";
import type { FixFacts } from "./buildFixPrompt.ts";

test("test_the_helper_file_line_gives_only_the_path", () => {
    // The real writer makes the helper file line of one test file.
    const eslintMessages = [{ line: 1, column: 1, message: listTestFileMessages()[0], text: "x" }];
    const helperLines = formatTestHelperLines({ sourcePath: "/r/a.test.ts", eslintMessages } as unknown as FixFacts);
    // A prompt file lists the test file and then that line.
    const promptPath = writeFakePrompt(createPromptFolder(), "helper", ["/r/a.test.ts"], helperLines);
    // The list holds the two paths and no other words.
    assert.deepEqual(readEditedFilePaths(promptPath, "/r"), ["/r/a.test.ts", "/r/aTestHelpers.ts"]);
});

test("test_no_prompt_file_gives_empty_text", () => {
    assert.equal(listPromptGroups(3, "/r", []), "");
});

test("test_fewer_prompt_files_than_helpers_give_one_group_for_each_prompt_file", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts"], ["/r/b.ts"]]);
    assert.deepEqual(listPromptCountsOfGroups(listPromptGroups(5, "/r", promptPaths)), [1, 1]);
});

test("test_one_helper_gets_every_prompt_file_in_input_order", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts"], ["/r/b.ts"], ["/r/c.ts"]]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(1, "/r", promptPaths)), [promptPaths]);
});

test("test_prompt_files_that_share_one_file_are_one_group", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts", "/r/shared.ts"], ["/r/shared.ts"], ["/r/shared.ts", "/r/c.ts"]]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(3, "/r", promptPaths)), [promptPaths]);
});

test("test_a_chain_of_three_prompt_files_is_one_group", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts", "/r/ab.ts"], ["/r/ab.ts", "/r/bc.ts"], ["/r/bc.ts", "/r/c.ts"]]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(3, "/r", promptPaths)), [promptPaths]);
});

test("test_a_prompt_file_with_no_marker_is_its_own_unit", () => {
    const folder = createPromptFolder();
    const noMarkerPath = writeFakePrompt(folder, "none", undefined);
    const listedPath = writeFakePrompt(folder, "listed", ["/r/a.ts"]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(2, "/r", [noMarkerPath, listedPath])), [[noMarkerPath], [listedPath]]);
});

test("test_a_prompt_file_with_an_empty_list_is_its_own_unit", () => {
    const folder = createPromptFolder();
    const emptyListPath = writeFakePrompt(folder, "empty", []);
    const listedPath = writeFakePrompt(folder, "listed", ["/r/a.ts"]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(2, "/r", [emptyListPath, listedPath])), [[emptyListPath], [listedPath]]);
});

test("test_a_relative_and_an_absolute_path_of_one_file_are_one_unit", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["src/a.ts"], ["/r/src/a.ts"]]);
    assert.deepEqual(parsePromptGroupText(listPromptGroups(2, "/r", promptPaths)), [promptPaths]);
});

test("test_five_units_of_sizes_3_1_1_1_1_over_two_helpers_give_counts_4_and_3", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/big.ts"], ["/r/big.ts"], ["/r/big.ts"], ["/r/b.ts"], ["/r/c.ts"], ["/r/d.ts"], ["/r/e.ts"]]);
    assert.deepEqual(listPromptCountsOfGroups(listPromptGroups(2, "/r", promptPaths)), [4, 3]);
});

test("test_each_prompt_file_is_in_exactly_one_group", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts"], ["/r/a.ts"], ["/r/c.ts"], ["/r/d.ts"], ["/r/e.ts"]]);
    const groupedPaths = parsePromptGroupText(listPromptGroups(3, "/r", promptPaths)).flat();
    assert.deepEqual([...groupedPaths].sort(), [...promptPaths].sort());
});

test("test_the_text_has_numbered_group_lines_and_one_blank_line_between_groups", () => {
    const folder = createPromptFolder();
    const promptPaths = writeFakePrompts(folder, [["/r/a.ts"], ["/r/b.ts"]]);
    const expectedText = `Group 1:\n- ${promptPaths[0]}\n\nGroup 2:\n- ${promptPaths[1]}`;
    assert.equal(listPromptGroups(2, "/r", promptPaths), expectedText);
});
