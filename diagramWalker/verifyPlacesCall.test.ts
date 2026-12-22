import { test } from "node:test";
import { assertPlaceListsMatchTextLists, assertProblemPlace, assertWarningPlace } from "./verifyPlacesTestHelpers.ts";
import { createCallerTextWithCallId, createCallerTextWithoutArrow, lastCallDecisionProblem, missingLimitCalleeText, missingLimitProblem, validatePlacedFile } from "./verifyPlacesCallTestHelpers.ts";
import { createCalleeText, createCalleeTextWithReturns, createCallerText, createMiniLoopBlocks, createMiniLoopEdges, createVerifyFolder, getCalleeRunNote, getLastCallCheck, writeDiagramFile } from "./verifyTestHelpers.ts";
import { buildDiagramText } from "./walkDiagramTestHelpers.ts";

test("place of block after a Call block that is not the last call decision is arrow Q_CALLED", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", "repoFolder is empty"));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, lastCallDecisionProblem, { blockId: "B_CALL", part: "arrow", name: "Q_CALLED" });
    assertPlaceListsMatchTextLists(result);
});

test("place of block after a Call block when the Call block has no arrow out is declaration null", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerTextWithoutArrow());
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, lastCallDecisionProblem, { blockId: "B_CALL", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of needs name that the passes line is absent for is declaration null", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("", getLastCallCheck()));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, "the called diagram needs repoFolder", { blockId: "B_CALL", part: "declaration", name: null });
    assertPlaceListsMatchTextLists(result);
});

test("place of needs name that the passes line does not give is noteKeyword passes", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeText("needs: repoFolder, other", getCalleeRunNote(), "result: Made<br/>returns: fixedList"));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, "the called diagram needs other", { blockId: "B_CALL", part: "noteKeyword", name: "passes" });
    assertPlaceListsMatchTextLists(result);
});

test("place of passes name that is not in the needs line is noteKeyword passes", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeTextWithReturns());
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder, extra", getLastCallCheck()));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, "the passes: name extra is not in the needs: line", { blockId: "B_CALL", part: "noteKeyword", name: "passes" });
    assertPlaceListsMatchTextLists(result);
});

test("place of passes name that has no value is noteKeyword passes", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", createCalleeText("needs: repoFolder, nothing", getCalleeRunNote(), "result: Made<br/>returns: fixedList"));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder, nothing", getLastCallCheck()));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, "the passes: name nothing has no value on every path", { blockId: "B_CALL", part: "noteKeyword", name: "passes" });
    assertPlaceListsMatchTextLists(result);
});

test("place of call file that does not exist is noteKeyword call", () => {
    const callerPath = writeDiagramFile(createVerifyFolder(), "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, "the call: file callee.mmd does not exist", { blockId: "B_CALL", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});

test("place of call file that calls this diagram again is noteKeyword call", () => {
    const callerPath = writeDiagramFile(createVerifyFolder(), "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck(), "caller.mmd"));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, "calls this diagram again, directly or through other diagrams", { blockId: "B_CALL", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});

test("place of problem inside the called file is the Call block noteKeyword call", () => {
    const folder = createVerifyFolder();
    const calleePath = writeDiagramFile(folder, "callee.mmd", missingLimitCalleeText);
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", getLastCallCheck()));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, `${calleePath}: ${missingLimitProblem}`, { blockId: "B_CALL", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});

test("place of problem two levels deep is the Call block of the checked file noteKeyword call", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "leaf.mmd", missingLimitCalleeText);
    writeDiagramFile(folder, "mid.mmd", createCallerTextWithCallId("B_CALL_MID", "passes: repoFolder", getLastCallCheck(), "leaf.mmd"));
    const mainPath = writeDiagramFile(folder, "main.mmd", createCallerTextWithCallId("B_CALL_MAIN", "passes: repoFolder", getLastCallCheck(), "mid.mmd"));
    const result = validatePlacedFile(mainPath);
    assertProblemPlace(result, missingLimitProblem, { blockId: "B_CALL_MAIN", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});

test("place of problem in the called file of the checked file alone is the Call block noteKeyword call", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "leaf.mmd", missingLimitCalleeText);
    const midPath = writeDiagramFile(folder, "mid.mmd", createCallerTextWithCallId("B_CALL_MID", "passes: repoFolder", getLastCallCheck(), "leaf.mmd"));
    const result = validatePlacedFile(midPath);
    assertProblemPlace(result, missingLimitProblem, { blockId: "B_CALL_MID", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});

test("place of warning of the called file is the Call block noteKeyword call", () => {
    const folder = createVerifyFolder();
    writeDiagramFile(folder, "callee.mmd", buildDiagramText(createMiniLoopBlocks("items is empty"), createMiniLoopEdges()));
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("", getLastCallCheck()));
    const result = validatePlacedFile(callerPath);
    assertWarningPlace(result, "has no visits to <decision> reach <visit limit> check", { blockId: "B_CALL", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});

test("place of own problem stays its own place when the called file has a problem too", () => {
    const folder = createVerifyFolder();
    const calleePath = writeDiagramFile(folder, "callee.mmd", missingLimitCalleeText);
    const callerPath = writeDiagramFile(folder, "caller.mmd", createCallerText("passes: repoFolder", "repoFolder is empty"));
    const result = validatePlacedFile(callerPath);
    assertProblemPlace(result, lastCallDecisionProblem, { blockId: "B_CALL", part: "arrow", name: "Q_CALLED" });
    assertProblemPlace(result, `${calleePath}: ${missingLimitProblem}`, { blockId: "B_CALL", part: "noteKeyword", name: "call" });
    assertPlaceListsMatchTextLists(result);
});
