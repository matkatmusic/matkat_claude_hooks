// test-helpers Builds small diagrams with disabled blocks and walks them to the first stop.
import { parseDiagram } from "./parseDiagram.ts";
import { buildDiagramText, createWalkFolder, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { createWalkState, type WalkState } from "./walkState.ts";
import { executeWalkToStop, type Stop } from "./walkSteps.ts";

export function createStartBlock(): TestBlock {
    return { id: "B_START", className: "Enter", label: "Start" };
}

export function createCompleteExitBlock(): TestBlock {
    return { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" };
}

export function createStoppedExitBlock(): TestBlock {
    return { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "Stopped", note: "result: Stopped" };
}

// A Command that would save a, b and c if it ran.
export function createDisabledCommandBlock(id: string, savesName?: string): TestBlock {
    const savesLine = savesName === undefined ? "" : `<br/>saves: ${savesName}`;
    return { id, className: "Command", label: id, note: `run: bun lines.ts a b c<br/>limit: 5${savesLine}`, enabled: false };
}

export function createCheckBlocks(checkText: string): TestBlock[] {
    return [
        { id: "Q_CHECK", className: "Decision", label: "Check?", note: `check: ${checkText}` },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
    ];
}

export function getYesNoEdges(): string[][] {
    return [["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_EXIT_STOPPED"]];
}

// The Decision is disabled. The route is the id of one of its choice blocks.
export function createDisabledCheckBlocks(checkText: string, route: unknown): TestBlock[] {
    const blocks = createCheckBlocks(checkText);
    blocks[0].enabled = false;
    blocks[0].routeWhenDisabled = route;
    return blocks;
}

// The Decision is disabled. It asks a question, so it needs the None of these fit choice, and that choice routes to an exit.
export function createDisabledAskBlocks(route: unknown): TestBlock[] {
    return [
        { id: "Q_ASK", className: "Decision", label: "Fine?", note: "ask: Is it fine?", enabled: false, routeWhenDisabled: route },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "Q_NONE", className: "None-fit-path", label: "None of these fit" },
    ];
}

export function createAgentWorkBlocks(enabled: boolean | undefined): TestBlock[] {
    return [
        createStartBlock(),
        { id: "B_WORK", className: "Agent-task", label: "Work", note: "do: Work<br/>saves: workList", enabled },
        createCompleteExitBlock(),
    ];
}

// The Agent-task is disabled and saves fixedList. The exit returns fixedList to the caller.
export function createDisabledCalleeBlocks(): TestBlock[] {
    return [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_INNER", className: "Agent-task", label: "Inner work", note: "do: Inner work<br/>saves: fixedList", enabled: false },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Made", note: "result: Made {fixedList}<br/>returns: fixedList" },
    ];
}

export interface WalkResult {
    stop: Stop;
    state: WalkState;
    printedLines: string[];
}

export function walkBlocksToStop(blocks: TestBlock[], edges: string[][]): WalkResult {
    const { folder } = createWalkFolder("");
    const diagram = parseDiagram(buildDiagramText(blocks, edges));
    const state = createWalkState("/d.mmd", diagram.enterId);
    const printedLines: string[] = [];
    const originalLog = console.log;
    console.log = (...words: unknown[]) => {
        printedLines.push(words.join(" "));
    };
    try {
        const stop = executeWalkToStop(diagram, state, folder);
        return { stop, state, printedLines };
    } finally {
        console.log = originalLog;
    }
}
