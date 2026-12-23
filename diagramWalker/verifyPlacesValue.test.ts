import { test } from "node:test";
import { createPassingBlocks, createPassingEdges, findTestBlock, removeTestEdge } from "./verifyTestHelpers.ts";
import { assertPlaceListsMatchTextLists, assertProblemPlace, validatePlacedBlocks } from "./verifyPlacesTestHelpers.ts";
import { buildPromptNote } from "./walkDiagramTestHelpers.ts";

test("place of a name with no value in a run line is noteKeyword run", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder} {ghost}<br/>limit: 5<br/>saves: items";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_LIST: {ghost} has no value on every path that leads to this block", { blockId: "B_LIST", part: "noteKeyword", name: "run" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a name with no value in an arg line is noteKeyword arg", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>arg: {ghost}<br/>limit: 5<br/>saves: items";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_LIST: {ghost} has no value on every path that leads to this block", { blockId: "B_LIST", part: "noteKeyword", name: "arg" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a name with no value in a prompt file is noteKeyword prompt", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").note = `${buildPromptNote("Fix {items} {ghost}")}<br/>saves: fixedList`;
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_FIX: {ghost} has no value on every path that leads to this block", { blockId: "B_FIX", part: "noteKeyword", name: "prompt" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a name with no value in an ask line is noteKeyword ask", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_ASK").note = "ask: Is {ghost} fixable?";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_ASK: {ghost} has no value on every path that leads to this block", { blockId: "Q_ASK", part: "noteKeyword", name: "ask" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a name with no value in a result line is noteKeyword result", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result: Done {ghost}";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_EXIT_COMPLETE: {ghost} has no value on every path that leads to this block", { blockId: "B_EXIT_COMPLETE", part: "noteKeyword", name: "result" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a name with no value in a check line is noteKeyword check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "check: ghost is empty";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_EMPTY: {ghost} has no value on every path that leads to this block", { blockId: "Q_EMPTY", part: "noteKeyword", name: "check" });
    assertPlaceListsMatchTextLists(result);
});

test("place of an Agent-task block followed by a non-Command block is arrow B_EXIT_STOPPED", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "B_FIX", "B_CHECK"), ["B_FIX", "B_EXIT_STOPPED"]];
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "B_FIX: the block directly after an Agent-task block must be a Command block", { blockId: "B_FIX", part: "arrow", name: "B_EXIT_STOPPED" });
    assertPlaceListsMatchTextLists(result);
});

test("place of an Agent-task block with no arrow out is declaration null", () => {
    const edges = removeTestEdge(createPassingEdges(), "B_FIX", "B_CHECK");
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "B_FIX: the block directly after an Agent-task block must be a Command block", { blockId: "B_FIX", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a saves name the next run line does not use is noteKeyword saves", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts<br/>limit: 5";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_FIX: the saves: name fixedList is not a {saved value name} in the run: line of B_CHECK", { blockId: "B_FIX", part: "noteKeyword", name: "saves" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a returns name with no value is noteKeyword returns", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result: Done<br/>returns: ghost";
    findTestBlock(blocks, "B_EXIT_STOPPED").note = "result: Stopped<br/>returns: ghost";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_EXIT_COMPLETE: returns: ghost has no value on every path that leads to this exit block", { blockId: "B_EXIT_COMPLETE", part: "noteKeyword", name: "returns" });
    assertPlaceListsMatchTextLists(result);
});

test("place of exit blocks with different returns names is noteKeyword returns", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result: Done<br/>returns: items";
    findTestBlock(blocks, "B_EXIT_STOPPED").note = "result: Stopped<br/>returns: repoFolder";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_EXIT_STOPPED: the returns: names differ from B_EXIT_COMPLETE", { blockId: "B_EXIT_STOPPED", part: "noteKeyword", name: "returns" });
    assertPlaceListsMatchTextLists(result);
});
