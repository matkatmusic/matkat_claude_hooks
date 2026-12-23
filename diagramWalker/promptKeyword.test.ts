import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createPassingBlocks, createPassingEdges, findTestBlock, validateTestBlocks } from "./verifyTestHelpers.ts";
import { computePromptInstruction, createFolderAsPromptFile, createPromptFolder, validatePromptNote } from "./promptKeywordTestHelpers.ts";
import { buildPromptNote } from "./walkDiagramTestHelpers.ts";

test("test_an_agent_task_with_only_a_prompt_line_passes_the_check", () => {
    assert.deepEqual(validatePromptNote("prompt: work.md", "Fix {repoFolder}\n").problems, []);
});

// test("test_an_agent_task_with_no_do_line_and_no_prompt_line_is_a_problem", () => {
//     const result = validatePromptNote("saves: items");
//     assert.ok(result.problems.includes("B_WORK: the class Agent-task needs a do: line or a prompt: line"), result.problems.join("\n"));
// });

test("test_an_agent_task_with_no_prompt_line_is_a_problem", () => {
    const result = validatePromptNote("saves: items");
    assert.ok(result.problems.includes("B_WORK: the class Agent-task needs a prompt: line"), result.problems.join("\n"));
});

// test("test_an_agent_task_with_a_do_line_and_a_prompt_line_is_a_problem", () => {
//     const result = validatePromptNote("do: Fix it<br/>prompt: work.md", "Fix it\n");
//     assert.deepEqual(result.problems, ["B_WORK: the class Agent-task needs a do: line or a prompt: line, not both"]);
//     assert.deepEqual(result.problemPlaces, [{ blockId: "B_WORK", part: "noteKeyword", name: "prompt" }]);
// });

test("test_a_prompt_line_with_no_path_is_a_problem", () => {
    assert.deepEqual(validatePromptNote("prompt:").problems, ["B_WORK: the class Agent-task needs a prompt: line"]);
});

test("test_a_prompt_file_that_does_not_exist_is_a_problem", () => {
    const result = validatePromptNote("prompt: gone.md");
    assert.deepEqual(result.problems, ["B_WORK: the prompt: file gone.md does not exist"]);
    assert.deepEqual(result.problemPlaces, [{ blockId: "B_WORK", part: "noteKeyword", name: "prompt" }]);
});

test("test_an_empty_prompt_file_is_a_problem", () => {
    assert.deepEqual(validatePromptNote("prompt: work.md", "\n").problems, ["B_WORK: the prompt: file work.md is empty"]);
});

test("test_a_name_in_a_prompt_file_that_has_no_value_is_a_problem", () => {
    assert.deepEqual(validatePromptNote("prompt: work.md", "Fix {nothing}\n").problems, ["B_WORK: {nothing} has no value on every path that leads to this block"]);
});

test("test_a_block_that_is_no_agent_task_does_not_allow_a_prompt_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note += "<br/>prompt: gone.md";
    const result = validateTestBlocks(blocks, createPassingEdges());
    assert.deepEqual(result.problems, ["B_CHECK: the class Command does not allow the keyword prompt:"]);
});

test("test_the_walker_gives_the_whole_prompt_file_with_its_values_filled_in", () => {
    const promptFolder = createPromptFolder("prompt: work.md", "Fix {repoFolder}\nThen stop.\n");
    assert.equal(computePromptInstruction(promptFolder), "Fix /my repo\nThen stop.");
});

test("test_the_walker_reads_a_prompt_path_with_spaces", () => {
    const promptFolder = createPromptFolder("prompt: my work.md", "Fix it\n", "my work.md");
    assert.equal(computePromptInstruction(promptFolder), "Fix it");
});

test("test_the_walker_reads_a_full_prompt_path", () => {
    const source = createPromptFolder(buildPromptNote("x"), "Fix it\n");
    const promptFolder = createPromptFolder(`prompt: ${join(source.folder, "work.md")}`);
    assert.equal(computePromptInstruction(promptFolder), "Fix it");
});

test("test_a_folder_in_place_of_a_prompt_file_throws", () => {
    assert.throws(computePromptInstruction.bind(null, createFolderAsPromptFile()), /EISDIR/);
});
