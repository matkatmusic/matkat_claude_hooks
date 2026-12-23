// test-helpers Builds small diagrams for the diagram verifier tests.
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseDiagram, parseDiagramLoosely, type Diagram, type RawDiagram } from "./parseDiagram.ts";
import { computeKnownValues } from "./valueFlow.ts";
import { validateDiagramGrammar, type VerifyResult } from "./verifyDiagramGrammar.ts";
import { buildDiagramText, buildPromptNote, type TestBlock } from "./walkDiagramTestHelpers.ts";

export function getLastCallCheck(): string {
    return "last 'call:' exited through its Exit-complete block";
}

export function getCalleeRunNote(): string {
    return "run: bun make.ts {repoFolder}<br/>limit: 5<br/>saves: fixedList";
}

// Every id in the edges becomes a Command block. An edge is [from, to].
export function buildPlainRawDiagram(edges: string[][]): RawDiagram {
    const blocks: TestBlock[] = [];
    const seenIds: string[] = [];
    for (const edge of edges) {
        for (const id of edge) {
            if (seenIds.includes(id))
                continue;
            seenIds.push(id);
            blocks.push({ id, className: "Command", label: id });
        }
    }
    return parseDiagramLoosely(buildDiagramText(blocks, edges));
}

function createLoopHeadBlocks(): TestBlock[] {
    return [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_LIST", className: "Command", label: "List", note: "run: bun list.ts {repoFolder}<br/>limit: 5<br/>saves: items" },
        { id: "Q_EMPTY", className: "Decision", label: "Empty?", note: "check: items is empty" },
        { id: "Q_EMPTY_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_EMPTY_N", className: "No-path", label: "No" },
    ];
}

function createLimitAndAskBlocks(): TestBlock[] {
    return [
        { id: "Q_LIMIT", className: "Decision", label: "Three visits?", note: "check: visits to Q_LIMIT reach 3" },
        { id: "Q_LIMIT_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_LIMIT_N", className: "No-path", label: "No" },
        { id: "Q_ASK", className: "Decision", label: "Fixable?", note: "ask: Is {items} fixable?" },
        { id: "Q_ASK_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_ASK_N", className: "No-path", label: "No" },
        { id: "Q_ASK_NONE", className: "None-fit-path", label: "None of these fit" },
    ];
}

function createWorkAndExitBlocks(): TestBlock[] {
    return [
        { id: "B_FIX", className: "Agent-task", label: "Fix", note: `${buildPromptNote("Fix {items}")}<br/>saves: fixedList` },
        { id: "B_CHECK", className: "Command", label: "Check", note: "run: bun verify.ts {fixedList}<br/>limit: 5" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done {repoFolder}" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "Stopped", note: "result: Stopped {items}" },
    ];
}

// A small diagram that passes every rule, with a loop, a visit check and an ask.
export function createPassingBlocks(): TestBlock[] {
    return [...createLoopHeadBlocks(), ...createLimitAndAskBlocks(), ...createWorkAndExitBlocks()];
}

export function createPassingEdges(): string[][] {
    return [
        ["B_START", "B_LIST"], ["B_LIST", "Q_EMPTY"], ["Q_EMPTY", "Q_EMPTY_Y"], ["Q_EMPTY", "Q_EMPTY_N"],
        ["Q_EMPTY_Y", "B_EXIT_COMPLETE"], ["Q_EMPTY_N", "Q_LIMIT"], ["Q_LIMIT", "Q_LIMIT_Y"], ["Q_LIMIT", "Q_LIMIT_N"],
        ["Q_LIMIT_Y", "B_EXIT_STOPPED"], ["Q_LIMIT_N", "Q_ASK"], ["Q_ASK", "Q_ASK_Y"], ["Q_ASK", "Q_ASK_N"], ["Q_ASK", "Q_ASK_NONE"],
        ["Q_ASK_Y", "B_FIX"], ["Q_ASK_N", "B_EXIT_STOPPED"], ["Q_ASK_NONE", "B_EXIT_STOPPED"], ["B_FIX", "B_CHECK"], ["B_CHECK", "B_LIST"],
    ];
}

export function findTestBlock(blocks: TestBlock[], id: string): TestBlock {
    for (const block of blocks) {
        if (block.id === id)
            return block;
    }
    throw new Error(`The test diagram has no block ${id}`);
}

export function removeTestEdge(edges: string[][], from: string, to: string): string[][] {
    const keptEdges: string[][] = [];
    for (const edge of edges) {
        const isRemovedEdge = edge[0] === from && edge[1] === to;
        if (!isRemovedEdge)
            keptEdges.push(edge);
    }
    return keptEdges;
}

export function createVerifyFolder(): string {
    return mkdtempSync(join(tmpdir(), "verify test "));
}

// The check program wants each run: source file to exist: the folder gets an empty file for each.
function writeStubSourceFiles(folder: string, text: string): void {
    for (const match of text.matchAll(/run: [^\s<"]+ ([^\s<"{-][^\s<"/]*)/g)) {
        const stubPath = join(folder, match[1]);
        if (!existsSync(stubPath))
            writeFileSync(stubPath, "");
    }
}

export function writeDiagramFile(folder: string, fileName: string, text: string): string {
    const filePath = join(folder, fileName);
    writeFileSync(filePath, text);
    writeStubSourceFiles(folder, text);
    return filePath;
}

export function createFakeChecker(script: string): string {
    return writeDiagramFile(createVerifyFolder(), "fakeChecker.ts", script);
}

export function writePassingDiagram(): string {
    return writeDiagramFile(createVerifyFolder(), "test.mmd", buildDiagramText(createPassingBlocks(), createPassingEdges()));
}

export function validateDiagramText(text: string): VerifyResult {
    const filePath = writeDiagramFile(createVerifyFolder(), "test.mmd", text);
    return validateDiagramGrammar(filePath);
}

export function validateTestBlocks(blocks: TestBlock[], edges: string[][]): VerifyResult {
    return validateDiagramText(buildDiagramText(blocks, edges));
}

// A line passes when it contains the expected text.
export function assertHasLine(lines: string[], expectedText: string): void {
    let hasLine = false;
    for (const line of lines) {
        if (line.includes(expectedText))
            hasLine = true;
    }
    assert.ok(hasLine, `Expected a line with: ${expectedText}\nLines:\n${lines.join("\n")}`);
}

export function createFlowDiagram(blockSpecs: string[][], edges: string[][]): RawDiagram {
    const blocks: TestBlock[] = [];
    for (const [id, className, note] of blockSpecs)
        blocks.push({ id, className, label: id, note });
    return parseDiagramLoosely(buildDiagramText(blocks, edges));
}

export function listKnownNames(diagram: RawDiagram, blockId: string, returned: Record<string, string[]> = {}): string[] {
    return [...computeKnownValues(diagram, "B_START", returned)[blockId]].sort();
}

// Enter, a decision Q_A with a check, a decision Q_B, and one exit. The checks name these decisions.
export function createTwoDecisionDiagram(): Diagram {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "Q_A", className: "Decision", label: "A?", note: "check: items is empty" },
        { id: "Q_B", className: "Decision", label: "B?", note: "check: items is empty" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "End", note: "result: End" },
    ];
    const edges = [["B_START", "Q_A"], ["Q_A", "Q_Y"], ["Q_A", "Q_N"], ["Q_Y", "Q_B"], ["Q_N", "B_EXIT_STOPPED"], ["Q_B", "B_EXIT_STOPPED"]];
    return parseDiagram(buildDiagramText(blocks, edges));
}

export function createMiniLoopBlocks(visitCheckText: string): TestBlock[] {
    return [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "Q_BEFORE", className: "Decision", label: "Before?", note: "check: visits to Q_BEFORE reach 2" },
        { id: "Q_BEFORE_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_BEFORE_N", className: "No-path", label: "No" },
        { id: "B_STEP", className: "Command", label: "Step", note: "run: bun x.ts<br/>limit: 5" },
        { id: "Q_LOOP", className: "Decision", label: "Again?", note: `check: ${visitCheckText}` },
        { id: "Q_LOOP_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_LOOP_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "Stopped", note: "result: Stopped" },
    ];
}

export function createMiniLoopEdges(): string[][] {
    return [
        ["B_START", "Q_BEFORE"], ["Q_BEFORE", "Q_BEFORE_Y"], ["Q_BEFORE", "Q_BEFORE_N"], ["Q_BEFORE_Y", "B_EXIT_STOPPED"], ["Q_BEFORE_N", "B_STEP"],
        ["B_STEP", "Q_LOOP"], ["Q_LOOP", "Q_LOOP_Y"], ["Q_LOOP", "Q_LOOP_N"], ["Q_LOOP_Y", "B_EXIT_COMPLETE"], ["Q_LOOP_N", "B_STEP"],
    ];
}

export function createTwoLoopBlocks(secondLoopCheckText: string): TestBlock[] {
    const blocks = createMiniLoopBlocks("items was seen before");
    findTestBlock(blocks, "B_STEP").note = "run: bun x.ts<br/>limit: 5<br/>saves: items";
    blocks.push({ id: "B_STEP_TWO", className: "Command", label: "Step two", note: "run: bun x.ts<br/>limit: 5" });
    blocks.push({ id: "Q_LOOP_TWO", className: "Decision", label: "Again two?", note: `check: ${secondLoopCheckText}` });
    blocks.push({ id: "Q_LOOP_TWO_Y", className: "Yes-path", label: "Yes" });
    blocks.push({ id: "Q_LOOP_TWO_N", className: "No-path", label: "No" });
    return blocks;
}

export function createTwoLoopEdges(): string[][] {
    const edges = removeTestEdge(createMiniLoopEdges(), "Q_BEFORE_Y", "B_EXIT_STOPPED");
    const secondLoopEdges = [["Q_BEFORE_Y", "B_STEP_TWO"], ["B_STEP_TWO", "Q_LOOP_TWO"], ["Q_LOOP_TWO", "Q_LOOP_TWO_Y"], ["Q_LOOP_TWO", "Q_LOOP_TWO_N"], ["Q_LOOP_TWO_Y", "B_EXIT_STOPPED"], ["Q_LOOP_TWO_N", "B_STEP_TWO"]];
    return [...edges, ...secondLoopEdges];
}

// One loop: B_CALL, Q_CALLED, Q_CALLED_Y, Q_SEEN, Q_SEEN_N. Its only loop check is the was seen before check of Q_SEEN.
export function createCallLoopDiagram(): RawDiagram {
    const blockSpecs = [
        ["B_START", "Enter", "needs: repoFolder"], ["B_CALL", "Call", "call: callee.mmd"],
        ["Q_CALLED", "Decision", `check: ${getLastCallCheck()}`], ["Q_CALLED_Y", "Yes-path", ""], ["Q_CALLED_N", "No-path", ""],
        ["Q_SEEN", "Decision", "check: fixedList was seen before"], ["Q_SEEN_Y", "Yes-path", ""], ["Q_SEEN_N", "No-path", ""],
        ["B_EXIT_COMPLETE", "Exit-complete", "result: Done"], ["B_EXIT_STOPPED", "Exit-stopped", "result: Stopped"],
    ];
    const edges = [
        ["B_START", "B_CALL"], ["B_CALL", "Q_CALLED"], ["Q_CALLED", "Q_CALLED_Y"], ["Q_CALLED", "Q_CALLED_N"], ["Q_CALLED_N", "B_EXIT_STOPPED"],
        ["Q_CALLED_Y", "Q_SEEN"], ["Q_SEEN", "Q_SEEN_Y"], ["Q_SEEN", "Q_SEEN_N"], ["Q_SEEN_Y", "B_EXIT_COMPLETE"], ["Q_SEEN_N", "B_CALL"],
    ];
    return createFlowDiagram(blockSpecs, edges);
}

export function createCallerText(passesNote: string, checkText: string, callPath = "callee.mmd"): string {
    const callNote = passesNote === "" ? `call: ${callPath}` : `call: ${callPath}<br/>${passesNote}`;
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_CALL", className: "Call", label: "Call", note: callNote },
        { id: "Q_CALLED", className: "Decision", label: "Complete?", note: `check: ${checkText}` },
        { id: "Q_CALLED_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_CALLED_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done {fixedList}" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "Stopped", note: "result: Stopped {lastCallResult}" },
    ];
    const edges = [["B_START", "B_CALL"], ["B_CALL", "Q_CALLED"], ["Q_CALLED", "Q_CALLED_Y"], ["Q_CALLED", "Q_CALLED_N"], ["Q_CALLED_Y", "B_EXIT_COMPLETE"], ["Q_CALLED_N", "B_EXIT_STOPPED"]];
    return buildDiagramText(blocks, edges);
}

export function createCalleeText(needsNote: string, runNote: string, exitNote: string): string {
    const blocks: TestBlock[] = [
        { id: "B_START", className: "Enter", label: "Start", note: needsNote },
        { id: "B_MAKE", className: "Command", label: "Make", note: runNote },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: exitNote },
    ];
    return buildDiagramText(blocks, [["B_START", "B_MAKE"], ["B_MAKE", "B_EXIT_COMPLETE"]]);
}

export function createCalleeTextWithReturns(): string {
    return createCalleeText("needs: repoFolder", getCalleeRunNote(), "result: Made<br/>returns: fixedList");
}
