import { test } from "node:test";
import { createPassingBlocks, createPassingEdges, findTestBlock } from "./verifyTestHelpers.ts";
import { assertPlaceListsMatchTextLists, assertProblemPlace, validatePlacedBlocks } from "./verifyPlacesTestHelpers.ts";

test("place of a disabled Exit-complete block is propsKey enabled", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").enabled = false;
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_EXIT_COMPLETE: the class Exit-complete cannot be disabled", { blockId: "B_EXIT_COMPLETE", part: "propsKey", name: "enabled" });
    assertPlaceListsMatchTextLists(result);
});

test("place of routeWhenDisabled on a Command is propsKey routeWhenDisabled", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").routeWhenDisabled = "Q_EMPTY";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_LIST: routeWhenDisabled is allowed only on a Decision", { blockId: "B_LIST", part: "propsKey", name: "routeWhenDisabled" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a disabled Decision with no routeWhenDisabled is propsKey enabled", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_LIMIT").enabled = false;
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_LIMIT: a Decision with \"enabled\":false needs a routeWhenDisabled", { blockId: "Q_LIMIT", part: "propsKey", name: "enabled" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a routeWhenDisabled that is not a text is propsKey routeWhenDisabled", () => {
    const blocks = createPassingBlocks();
    const decision = findTestBlock(blocks, "Q_LIMIT");
    decision.enabled = false;
    decision.routeWhenDisabled = 5;
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_LIMIT: the routeWhenDisabled must be a text", { blockId: "Q_LIMIT", part: "propsKey", name: "routeWhenDisabled" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a routeWhenDisabled that is not a next block is propsKey routeWhenDisabled", () => {
    const blocks = createPassingBlocks();
    const decision = findTestBlock(blocks, "Q_LIMIT");
    decision.enabled = false;
    decision.routeWhenDisabled = "B_FIX";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_LIMIT: the routeWhenDisabled B_FIX is not an immediate next block", { blockId: "Q_LIMIT", part: "propsKey", name: "routeWhenDisabled" });
    assertPlaceListsMatchTextLists(result);
});

test("place of each problem is its own when a bad route and a disabled Exit-complete are in one diagram", () => {
    const blocks = createPassingBlocks();
    const decision = findTestBlock(blocks, "Q_LIMIT");
    decision.enabled = false;
    decision.routeWhenDisabled = "B_FIX";
    findTestBlock(blocks, "B_EXIT_COMPLETE").enabled = false;
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_LIMIT: the routeWhenDisabled B_FIX is not an immediate next block", { blockId: "Q_LIMIT", part: "propsKey", name: "routeWhenDisabled" });
    assertProblemPlace(result, "B_EXIT_COMPLETE: the class Exit-complete cannot be disabled", { blockId: "B_EXIT_COMPLETE", part: "propsKey", name: "enabled" });
    assertPlaceListsMatchTextLists(result);
});
