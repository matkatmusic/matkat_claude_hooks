import { test } from "node:test";
import { createPassingBlocks, createPassingEdges, findTestBlock, removeTestEdge } from "./verifyTestHelpers.ts";
import { assertPlaceListsMatchTextLists, assertProblemPlace, validatePlacedBlocks } from "./verifyPlacesTestHelpers.ts";

test("place of a diagram with no Enter block is null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_START").className = "Command";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "diagram: the diagram has no Enter block", null);
    assertPlaceListsMatchTextLists(result);
});

test("place of a diagram with two Enter blocks is null", () => {
    const blocks = [...createPassingBlocks(), { id: "B_START_TWO", className: "Enter", label: "Start two" }];
    const edges = [...createPassingEdges(), ["B_START_TWO", "B_LIST"]];
    const result = validatePlacedBlocks(blocks, edges);
    assertProblemPlace(result, "diagram: the diagram has 2 Enter blocks", null);
    assertPlaceListsMatchTextLists(result);
});

test("place of an arrow into the Enter block is arrow B_START on B_CHECK", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST"), ["B_CHECK", "B_START"]];
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "B_START: an arrow goes into the Enter block, from B_CHECK", { blockId: "B_CHECK", part: "arrow", name: "B_START" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a diagram with no Exit-complete block is null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").className = "Exit-stopped";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "diagram: the diagram has no Exit-complete block", null);
    assertPlaceListsMatchTextLists(result);
});

test("place of a block the Enter block cannot reach is declaration of B_LOST", () => {
    const blocks = [...createPassingBlocks(), { id: "B_LOST", className: "Command", label: "Lost", note: "run: bun x.ts<br/>limit: 5" }];
    const edges = [...createPassingEdges(), ["B_LOST", "B_LIST"]];
    const result = validatePlacedBlocks(blocks, edges);
    assertProblemPlace(result, "B_LOST: the Enter block cannot reach this block", { blockId: "B_LOST", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a block with no route to an exit block is declaration of B_TRAP", () => {
    const blocks = [...createPassingBlocks(), { id: "B_TRAP", className: "Command", label: "Trap", note: "run: bun x.ts<br/>limit: 5" }];
    const edges = [...removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST"), ["B_CHECK", "B_TRAP"], ["B_TRAP", "B_TRAP"]];
    const result = validatePlacedBlocks(blocks, edges);
    assertProblemPlace(result, "B_TRAP: no route leads from this block to an exit block", { blockId: "B_TRAP", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

// Two Enter blocks (null place), an arrow into an Enter block (placed), and no Exit-complete block (null place).
test("place list of a diagram with mixed problems has the length of the problem list", () => {
    const blocks = [...createPassingBlocks(), { id: "B_START_TWO", className: "Enter", label: "Start two" }];
    findTestBlock(blocks, "B_EXIT_COMPLETE").className = "Exit-stopped";
    const edges = [...removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST"), ["B_CHECK", "B_START"], ["B_START_TWO", "B_LIST"]];
    const result = validatePlacedBlocks(blocks, edges);
    assertProblemPlace(result, "diagram: the diagram has 2 Enter blocks", null);
    assertProblemPlace(result, "B_START: an arrow goes into the Enter block, from B_CHECK", { blockId: "B_CHECK", part: "arrow", name: "B_START" });
    assertProblemPlace(result, "diagram: the diagram has no Exit-complete block", null);
    assertPlaceListsMatchTextLists(result);
});
