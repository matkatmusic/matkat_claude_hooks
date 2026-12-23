import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { createPassingBlocks, createPassingEdges, findTestBlock, validateTestBlocks } from "./verifyTestHelpers.ts";
import { validatePromptNote } from "./promptKeywordTestHelpers.ts";
import { buildAgentDiagramText, buildPromptNote, createWalkFolder, executeWalker, executeWalkerRaw, formatDoProblem } from "./walkDiagramTestHelpers.ts";

test("test_a_do_line_is_the_one_problem_of_its_block", () => {
    const result = validatePromptNote("do: Fix it");
    assert.deepEqual(result.problems, [formatDoProblem("B_WORK")]);
    assert.deepEqual(result.problemPlaces, [{ blockId: "B_WORK", part: "noteKeyword", name: "do" }]);
});

test("test_a_do_line_next_to_a_prompt_line_is_a_problem", () => {
    assert.deepEqual(validatePromptNote("do: Fix it<br/>prompt: work.md", "Fix it\n").problems, [formatDoProblem("B_WORK")]);
});

test("test_a_do_line_with_no_text_is_a_problem", () => {
    assert.deepEqual(validatePromptNote("do:").problems, [formatDoProblem("B_WORK")]);
});

test("test_a_value_name_in_a_do_line_adds_no_second_problem", () => {
    assert.deepEqual(validatePromptNote("do: Fix {nothing}").problems, [formatDoProblem("B_WORK")]);
});

test("test_a_later_note_line_that_starts_with_do_is_a_do_line", () => {
    assert.deepEqual(validatePromptNote("prompt: work.md<br/>do: more", "Fix it\n").problems, [formatDoProblem("B_WORK")]);
});

test("test_two_do_lines_in_one_block_give_one_problem", () => {
    assert.deepEqual(validatePromptNote("do: one<br/>do: two").problems, [formatDoProblem("B_WORK")]);
});

test("test_a_do_line_on_a_command_block_gets_the_same_problem", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note += "<br/>do: Fix it";
    const result = validateTestBlocks(blocks, createPassingEdges());
    assert.deepEqual(result.problems, [formatDoProblem("B_CHECK")]);
});

test("test_the_walker_does_not_start_a_diagram_with_a_do_line", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText("do: Fix"));
    const run = executeWalkerRaw(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes(formatDoProblem("B_WORK")), run.stderr);
});

test("test_the_next_step_refuses_a_diagram_that_got_a_do_line_during_the_walk", { timeout: 60000 }, () => {
    const { diagramPath, folder, walkName } = createWalkFolder(buildAgentDiagramText(buildPromptNote("Fix")));
    executeWalker(["start", diagramPath, walkName, `repoFolder=${folder}`], folder);
    writeFileSync(diagramPath, buildAgentDiagramText("do: Fix"));
    const run = executeWalkerRaw(["next", walkName, "B_WORK"], folder);
    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes(formatDoProblem("B_WORK")), run.stderr);
});
