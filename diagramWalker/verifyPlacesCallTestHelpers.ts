// test-helpers Builds caller diagrams and reads place lists for the Call block place tests.
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";
import type { PlacedVerifyResult } from "./verifyPlacesTestHelpers.ts";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { createCalleeText, createCallerText } from "./verifyTestHelpers.ts";

export const lastCallDecisionProblem = "the block after a Call block must be a decision";
export const missingLimitProblem = "B_MAKE: the run: line needs a limit: line";
export const missingLimitCalleeText = createCalleeText("needs: repoFolder", "run: bun make.ts<br/>saves: fixedList", "result: Made<br/>returns: fixedList");

export function validatePlacedFile(filePath: string): PlacedVerifyResult {
    return validateDiagramGrammar(filePath) as unknown as PlacedVerifyResult;
}

// The Call block has no arrow out.
export function createCallerTextWithoutArrow(): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_CALL", className: "Call", label: "Call", note: "call: callee.mmd<br/>passes: repoFolder" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_CALL"]]);
}

// The Call block gets another ID, so a place with the wrong file shows in the block ID.
export function createCallerTextWithCallId(callId: string, passesNote: string, checkText: string, callPath: string): string {
    return createCallerText(passesNote, checkText, callPath).replaceAll("B_CALL", callId);
}
