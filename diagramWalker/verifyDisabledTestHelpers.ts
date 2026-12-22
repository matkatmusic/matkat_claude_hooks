// test-helpers Builds diagrams with disabled blocks for the diagram verifier tests.
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { validateDiagramGrammar, type VerifyResult } from "./verifyDiagramGrammar.ts";
import { createFolderWithFiles } from "./verifyRunLineTestHelpers.ts";
import { createCalleeTextWithReturns, createPassingBlocks, createPassingEdges, findTestBlock, getLastCallCheck, validateTestBlocks, writeDiagramFile } from "./verifyTestHelpers.ts";

// The passing diagram, with the blocks changed by the change function.
export function validatePassingDiagramWithChange(change: (blocks: TestBlock[]) => void): VerifyResult {
    const blocks = createPassingBlocks();
    change(blocks);
    return validateTestBlocks(blocks, createPassingEdges());
}

export function disablePassingBlock(blocks: TestBlock[], id: string): void {
    findTestBlock(blocks, id).enabled = false;
}

export function disablePassingDecision(blocks: TestBlock[], id: string, route: unknown): void {
    const decision = findTestBlock(blocks, id);
    decision.enabled = false;
    decision.routeWhenDisabled = route;
}

export function assertHasNoLine(lines: string[], unexpectedText: string): void {
    for (const line of lines)
        assert.ok(!line.includes(unexpectedText), `Expected no line with: ${unexpectedText}\nLines:\n${lines.join("\n")}`);
}

// A route problem line starts with the block id and holds the word routeWhenDisabled.
export function assertHasRouteProblem(lines: string[], id: string): void {
    let hasRouteProblem = false;
    for (const line of lines) {
        if (line.startsWith(`${id}:`) && line.includes("routeWhenDisabled"))
            hasRouteProblem = true;
    }
    assert.ok(hasRouteProblem, `Expected a routeWhenDisabled problem for ${id}\nLines:\n${lines.join("\n")}`);
}

export function assertHasNoRouteProblem(lines: string[]): void {
    assertHasNoLine(lines, "routeWhenDisabled");
}

// Enter, a command, a visit limit decision, and two exits. Q_Y leaves the loop and Q_N goes back to the command.
export function createLoopBlocks(): TestBlock[] {
    return [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_CMD", className: "Command", label: "Command", note: "run: bun make.ts<br/>limit: 5" },
        { id: "Q_CHECK", className: "Decision", label: "Three?", note: "check: visits to Q_CHECK reach 3" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
}

export function createLoopEdges(): string[][] {
    return [["B_START", "B_CMD"], ["B_CMD", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_CMD"]];
}

// The loop without a way out: the Yes block goes back to the command, and no arrow goes to the exit.
export function createNoExitLoopEdges(): string[][] {
    return [["B_START", "B_CMD"], ["B_CMD", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_CMD"], ["Q_N", "B_CMD"]];
}

export function validateLoopDiagram(blocks: TestBlock[], edges: string[][]): VerifyResult {
    const folder = createFolderWithFiles(["make.ts"]);
    const diagramPath = join(folder, "diagram.mmd");
    writeFileSync(diagramPath, buildDiagramText(blocks, edges));
    return validateDiagramGrammar(diagramPath);
}

export interface BranchDiagram {
    blocks: TestBlock[];
    edges: string[][];
}

export function getPlainCommandNote(): string {
    return "run: bun make.ts<br/>limit: 5";
}

// Enter, a disabled Decision routed to Q_Y, and Exit-complete. Each side holds its Command blocks in a row. A join Command sits before the exit when joinNote is given.
export function createDisabledBranchDiagram(yesNotes: string[], noNotes: string[], joinNote?: string): BranchDiagram {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "Q_CHECK", className: "Decision", label: "Check?", note: "check: visits to Q_CHECK reach 3", enabled: false, routeWhenDisabled: "Q_Y" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    const edges: string[][] = [["B_START", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"]];
    let afterSidesId = "B_EXIT_COMPLETE";
    if (joinNote !== undefined) {
        blocks.push({ id: "B_JOIN", className: "Command", label: "Join", note: joinNote });
        edges.push(["B_JOIN", "B_EXIT_COMPLETE"]);
        afterSidesId = "B_JOIN";
    }
    for (const [sideName, firstId, notes] of [["YES", "Q_Y", yesNotes], ["NO", "Q_N", noNotes]] as [string, string, string[]][]) {
        let previousId = firstId;
        for (const [index, note] of notes.entries()) {
            const id = `B_${sideName}_${index + 1}`;
            blocks.push({ id, className: "Command", label: id, note });
            edges.push([previousId, id]);
            previousId = id;
        }
        edges.push([previousId, afterSidesId]);
    }
    return { blocks, edges };
}

// A callee with a disabled Decision that has an exit behind each side.
export function createCalleeTextWithDisabledDecision(): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_MAKE", className: "Command", label: "Make", note: "run: bun make.ts {repoFolder}<br/>limit: 5<br/>saves: fixedList" },
        { id: "Q_ONE", className: "Decision", label: "One?", note: "check: visits to Q_ONE reach 1", enabled: false, routeWhenDisabled: "Q_ONE_Y" },
        { id: "Q_ONE_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_ONE_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Made<br/>returns: fixedList" },
    ];
    const edges = [["B_START", "B_MAKE"], ["B_MAKE", "Q_ONE"], ["Q_ONE", "Q_ONE_Y"], ["Q_ONE", "Q_ONE_N"], ["Q_ONE_Y", "B_EXIT_COMPLETE"], ["Q_ONE_N", "B_EXIT_COMPLETE"]];
    return buildDiagramText(blocks, edges);
}

// Enter, a Call, the last call decision, and two exits.
export function createCallerBlocks(): TestBlock[] {
    return [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_CALL", className: "Call", label: "Call", note: "call: callee.mmd<br/>passes: repoFolder" },
        { id: "Q_CALLED", className: "Decision", label: "Complete?", note: `check: ${getLastCallCheck()}` },
        { id: "Q_CALLED_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_CALLED_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done {fixedList}" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "Stopped", note: "result: Stopped {lastCallResult}" },
    ];
}

export function createCallerEdges(): string[][] {
    return [["B_START", "B_CALL"], ["B_CALL", "Q_CALLED"], ["Q_CALLED", "Q_CALLED_Y"], ["Q_CALLED", "Q_CALLED_N"], ["Q_CALLED_Y", "B_EXIT_COMPLETE"], ["Q_CALLED_N", "B_EXIT_STOPPED"]];
}

// The folder holds callee.mmd only when calleeText is given.
export function validateCallerBlocks(blocks: TestBlock[], calleeText: string | undefined): VerifyResult {
    const folder = createFolderWithFiles([]);
    if (calleeText !== undefined)
        writeDiagramFile(folder, "callee.mmd", calleeText);
    const callerPath = writeDiagramFile(folder, "caller.mmd", buildDiagramText(blocks, createCallerEdges()));
    return validateDiagramGrammar(callerPath);
}

export function validateDisabledCallerWithGoodCallee(): VerifyResult {
    const blocks = createCallerBlocks();
    findTestBlock(blocks, "B_CALL").enabled = false;
    return validateCallerBlocks(blocks, createCalleeTextWithReturns());
}
