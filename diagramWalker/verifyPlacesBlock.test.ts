import { test } from "node:test";
import { buildDiagramText, buildPromptNote } from "./walkDiagramTestHelpers.ts";
import { createPassingBlocks, createPassingEdges, findTestBlock, removeTestEdge } from "./verifyTestHelpers.ts";
import { assertPlaceListsMatchTextLists, assertProblemPlace, validatePlacedBlocks, validatePlacedText } from "./verifyPlacesTestHelpers.ts";

test("place of a block with no class is classLine null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").className = "";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_CHECK: the block has no class", { blockId: "B_CHECK", part: "classLine", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a block with two classes is classLine null", () => {
    const text = buildDiagramText(createPassingBlocks(), createPassingEdges()) + "  class B_CHECK Agent-task\n";
    const result = validatePlacedText(text);
    assertProblemPlace(result, "B_CHECK: the block has more than one class", { blockId: "B_CHECK", part: "classLine", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a class that is not in the table is classLine null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").className = "Magic";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_CHECK: the class Magic is not in the Block kinds table", { blockId: "B_CHECK", part: "classLine", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a note line with no keyword is noteKeyword null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").note = `Fix it<br/>${buildPromptNote("Fix {items}")}<br/>saves: fixedList`;
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_FIX: this note line has no keyword before it", { blockId: "B_FIX", part: "noteKeyword", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a keyword that the class does not allow is noteKeyword result", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts {fixedList}<br/>limit: 5<br/>result: Done";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_CHECK: the class Command does not allow the keyword result:", { blockId: "B_CHECK", part: "noteKeyword", name: "result" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a decision with no check and no ask is declaration null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_EMPTY: a decision needs exactly one check: line or ask: line", { blockId: "Q_EMPTY", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a decision with both a check and an ask is declaration null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "Q_EMPTY").note = "check: items is empty<br/>ask: Is {items} empty?";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "Q_EMPTY: a decision needs exactly one check: line or ask: line", { blockId: "Q_EMPTY", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a block with too many arrows out is declaration null", () => {
    const edges = [...createPassingEdges(), ["B_CHECK", "B_EXIT_STOPPED"]];
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "B_CHECK: the block needs 1 arrows out and has 2", { blockId: "B_CHECK", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a block with too few arrows out is declaration null", () => {
    const edges = removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST");
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "B_CHECK: the block needs 1 arrows out and has 0", { blockId: "B_CHECK", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a run line with no limit line is noteKeyword run", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>saves: items";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_LIST: the run: line needs a limit: line", { blockId: "B_LIST", part: "noteKeyword", name: "run" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a limit that is not a whole number is noteKeyword limit", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>limit: 2.5<br/>saves: items";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_LIST: the limit: line must be a whole number", { blockId: "B_LIST", part: "noteKeyword", name: "limit" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a command saves line with two names is noteKeyword saves", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_LIST").note = "run: bun list.ts {repoFolder}<br/>limit: 5<br/>saves: items, more";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_LIST: the saves: line of a Command block needs exactly one name", { blockId: "B_LIST", part: "noteKeyword", name: "saves" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a command with no run line is declaration null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "limit: 5";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_CHECK: the class Command needs a run: line", { blockId: "B_CHECK", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a call block with no call line is declaration null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").className = "Call";
    findTestBlock(blocks, "B_FIX").note = "passes: items";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_FIX: the class Call needs a call: line", { blockId: "B_FIX", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of an exit-complete block with no result line is declaration null", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_EXIT_COMPLETE: the class Exit-complete needs a result: line", { blockId: "B_EXIT_COMPLETE", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of a command with an empty run line is noteKeyword run", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "run:<br/>limit: 5";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_CHECK: the class Command needs a run: line", { blockId: "B_CHECK", part: "noteKeyword", name: "run" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a call block with an empty call line is noteKeyword call", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_FIX").className = "Call";
    findTestBlock(blocks, "B_FIX").note = "call:<br/>passes: items";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_FIX: the class Call needs a call: line", { blockId: "B_FIX", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});

test("place of an exit-complete block with an empty result line is noteKeyword result", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_EXIT_COMPLETE").note = "result:";
    const result = validatePlacedBlocks(blocks, createPassingEdges());
    assertProblemPlace(result, "B_EXIT_COMPLETE: the class Exit-complete needs a result: line", { blockId: "B_EXIT_COMPLETE", part: "noteKeyword", name: "result" });
    assertPlaceListsMatchTextLists(result);
});

test("place of a block that has no label line is declaration null", () => {
    const edges = [...removeTestEdge(createPassingEdges(), "B_CHECK", "B_LIST"), ["B_CHECK", "B_GHOST"]];
    const result = validatePlacedBlocks(createPassingBlocks(), edges);
    assertProblemPlace(result, "B_GHOST: this block has no label line", { blockId: "B_GHOST", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("places of three problems on one block each have their own part", () => {
    const blocks = createPassingBlocks();
    findTestBlock(blocks, "B_CHECK").note = "run: bun verify.ts {fixedList}<br/>result: Done";
    const edges = [...createPassingEdges(), ["B_CHECK", "B_EXIT_STOPPED"]];
    const result = validatePlacedBlocks(blocks, edges);
    assertProblemPlace(result, "B_CHECK: the run: line needs a limit: line", { blockId: "B_CHECK", part: "noteKeyword", name: "run" });
    assertProblemPlace(result, "B_CHECK: the class Command does not allow the keyword result:", { blockId: "B_CHECK", part: "noteKeyword", name: "result" });
    assertProblemPlace(result, "B_CHECK: the block needs 1 arrows out and has 2", { blockId: "B_CHECK", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});
