import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertHasLine, createPassingBlocks, createPassingEdges, findTestBlock, removeTestEdge, validateTestBlocks } from "./verifyTestHelpers.ts";
import { buildPromptNote } from "./walkDiagramTestHelpers.ts";

test("test_verifier_reports_a_mark_that_only_one_of_two_paths_gives", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_ASK").note = "ask: Is {fixedList} fixable?";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_ASK: {fixedList} has no value on every path that leads to this block");
});

test("test_verifier_passes_a_mark_that_every_path_gives", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").note = `${buildPromptNote("Fix {items} in {repoFolder}")}<br/>saves: fixedList`;
    assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()).problems, []);
});

test("test_verifier_reports_a_mark_of_a_name_that_a_forgets_line_took_away", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>limit: 5<br/>saves: items<br/>forgets: repoFolder";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_EXIT_COMPLETE: {repoFolder} has no value on every path that leads to this block");
});

test("test_verifier_reports_a_saved_value_name_of_a_check_that_has_no_value", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "check: nothing is empty";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "Q_EMPTY: {nothing} has no value on every path that leads to this block");
});

test("test_verifier_reports_a_returns_name_that_has_no_value", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result: Done<br/>returns: ghost";
    findTestBlock(blocks, "B_EXIT_STOPPED").note = "result: Stopped<br/>returns: ghost";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_EXIT_COMPLETE: returns: ghost has no value on every path that leads to this exit block");
});

test("test_verifier_passes_a_returns_name_that_has_a_value", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result: Done<br/>returns: items";
    findTestBlock(blocks, "B_EXIT_STOPPED").note = "result: Stopped<br/>returns: items";
    assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()).problems, []);
});

test("test_verifier_reports_exit_blocks_with_different_returns_names", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result: Done<br/>returns: items";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_EXIT_STOPPED: the returns: names differ from B_EXIT_COMPLETE");
});

test("test_verifier_reports_an_agent_task_that_is_followed_by_a_block_that_is_no_command", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "B_FIX", "B_CHECK"), ["B_FIX", "B_EXIT_STOPPED"]];
    assertHasLine(validateTestBlocks(createPassingBlocks(), edges).problems, "B_FIX: the block directly after an Agent-task block must be a Command block");
});

test("test_verifier_reports_an_agent_task_saves_name_that_the_next_run_line_does_not_use", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts<br/>limit: 5";
    assertHasLine(validateTestBlocks(blocks, createPassingEdges()).problems, "B_FIX: the saves: name fixedList is not a {saved value name} in the run: line of B_CHECK");
});

test("test_verifier_passes_an_agent_task_with_no_saves_line", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").note = buildPromptNote("Fix {items}");
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts<br/>limit: 5";
    assert.deepEqual(validateTestBlocks(blocks, createPassingEdges()).problems, []);
});
