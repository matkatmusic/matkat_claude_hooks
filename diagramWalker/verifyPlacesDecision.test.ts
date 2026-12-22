import { test } from "node:test";
import { createPassingBlocks, createPassingEdges, findTestBlock, removeTestEdge } from "./verifyTestHelpers.ts";
import { assertPlaceListsMatchTextLists, assertProblemPlace, validatePlacedBlocks } from "./verifyPlacesTestHelpers.ts";

test("place of an arrow to a block that is no choice is arrow B_CHECK", () => {
    const edges = [...createPassingEdges(), ["Q_EMPTY", "B_CHECK"]];
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "Q_EMPTY: an arrow of a decision must go to a choice block", { blockId: "Q_EMPTY", part: "arrow", name: "B_CHECK" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a decision with only one choice is declaration null", () => {
    const edges = removeTestEdge(createPassingEdges(), "Q_EMPTY", "Q_EMPTY_N");
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "Q_EMPTY: a decision needs 2 or more choices", { blockId: "Q_EMPTY", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of two choices with the same text is arrow Q_EMPTY_N", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY_N").label = "Yes";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_EMPTY: two choices have the same text", { blockId: "Q_EMPTY", part: "arrow", name: "Q_EMPTY_N" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a check that names a block that is no decision is noteKeyword check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits to Q_NOWHERE reach 3";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_LIMIT: the check names Q_NOWHERE", { blockId: "Q_LIMIT", part: "noteKeyword", name: "check" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a visit limit that is not a whole number is noteKeyword check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").note = "check: visits to Q_LIMIT reach 0";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_LIMIT: the visit limit must be a whole number", { blockId: "Q_LIMIT", part: "noteKeyword", name: "check" });
    assertPlaceListsMatchTextLists(result);
});

test("place of the choices of a check that are not Yes and No is declaration null", () => {
    const blocks = [...createPassingBlocks(), { id: "Q_EMPTY_X", className: "No-path", label: "Maybe" }];
    const edges = [...createPassingEdges(), ["Q_EMPTY", "Q_EMPTY_X"], ["Q_EMPTY_X", "B_EXIT_STOPPED"]];
    const result = validatePlacedBlocks(blocks, edges);
    assertProblemPlace(result, "Q_EMPTY: the choices of a check: decision must be exactly Yes and No", { blockId: "Q_EMPTY", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a check text that is none of the 4 forms is noteKeyword check", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "check: the sky is blue";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_EMPTY: the check: text is none of the 4 forms", { blockId: "Q_EMPTY", part: "noteKeyword", name: "check" });
    assertPlaceListsMatchTextLists(result);
});

test("place of an ask decision with no None of these fit choice is declaration null", () => {
    const edges = removeTestEdge(createPassingEdges(), "Q_ASK", "Q_ASK_NONE");
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "Q_ASK: an ask: decision needs a choice with the text", { blockId: "Q_ASK", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a None-fit-path block that leads to a block that is not Exit-stopped is arrow B_EXIT_COMPLETE", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "Q_ASK_NONE", "B_EXIT_STOPPED"), ["Q_ASK_NONE", "B_EXIT_COMPLETE"]];
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "Q_ASK_NONE: a None-fit-path block must lead to an Exit-stopped block", { blockId: "Q_ASK_NONE", part: "arrow", name: "B_EXIT_COMPLETE" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a None-fit-path block with no arrow out is declaration null", () => {
    const edges = removeTestEdge(createPassingEdges(), "Q_ASK_NONE", "B_EXIT_STOPPED");
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "Q_ASK_NONE: a None-fit-path block must lead to an Exit-stopped block", { blockId: "Q_ASK_NONE", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});
