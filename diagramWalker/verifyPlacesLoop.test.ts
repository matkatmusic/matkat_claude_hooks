import { test } from "node:test";
import { createMiniLoopBlocks, createMiniLoopEdges, createPassingBlocks, createPassingEdges, createTwoLoopBlocks, createTwoLoopEdges, findTestBlock } from "./verifyTestHelpers.ts";
import { assertPlaceListsMatchTextLists, assertProblemPlace, assertWarningPlace, validatePlacedBlocks } from "./verifyPlacesTestHelpers.ts";

test("place of a loop with no loop check is declaration of the first block of the loop", () => {
    const result = validatePlacedBlocks(createMiniLoopBlocks("items is empty"), createMiniLoopEdges());
    // assertProblemPlace(result, "the loop B_STEP > Q_LOOP > Q_LOOP_N has no loop check", { blockId: "B_STEP", part: "declaration", name: null });
    assertProblemPlace(result, "the arrow Q_LOOP_N --> B_STEP closes a loop that has no loop check", { blockId: "B_STEP", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a loop with no visit check is declaration of the first block of the loop", () => {
    const result = validatePlacedBlocks(createMiniLoopBlocks("items is empty"), createMiniLoopEdges());
    assertWarningPlace(result, "has no visits to <decision> reach <visit limit> check", { blockId: "B_STEP", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a block that forgets a saved value of a was seen before check is noteKeyword forgets", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: items was seen before";
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts {fixedList}<br/>limit: 5<br/>forgets: items";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertWarningPlace(result, "B_CHECK: this block forgets items", { blockId: "B_CHECK", part: "noteKeyword", name: "forgets" });
    assertPlaceListsMatchTextLists(result);
});

test("place of each loop with no loop check is declaration of its own first block", () => {
    const blocks = createTwoLoopBlocks("items is empty");
    findTestBlock(blocks, "Q_LOOP").note = "check: items is empty";
    const result = validatePlacedBlocks(blocks, createTwoLoopEdges());
    // assertProblemPlace(result, "B_STEP: the loop B_STEP > ", { blockId: "B_STEP", part: "declaration", name: null });
    // assertProblemPlace(result, "B_STEP_TWO: the loop B_STEP_TWO > ", { blockId: "B_STEP_TWO", part: "declaration", name: null });
    assertProblemPlace(result, "B_STEP: the arrow Q_LOOP_N --> B_STEP ", { blockId: "B_STEP", part: "declaration", name: null });
    assertProblemPlace(result, "B_STEP_TWO: the arrow Q_LOOP_TWO_N --> B_STEP_TWO ", { blockId: "B_STEP_TWO", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a problem and a warning at once is in the matching list of each", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: items is empty";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "has no loop check", { blockId: "B_LIST", part: "declaration", name: null });
    assertWarningPlace(result, "has no visits to <decision> reach <visit limit> check", { blockId: "B_LIST", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});
