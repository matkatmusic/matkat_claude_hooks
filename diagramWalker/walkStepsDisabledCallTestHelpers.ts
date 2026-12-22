// test-helpers Builds callers with a disabled Call and called diagrams on disk, then walks the run file.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDiagramText, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { createCallFolder, createCallerRunFile } from "./walkCallTestHelpers.ts";
import { executeRunFileToStop } from "./walkCalls.ts";
import type { WalkState } from "./walkState.ts";
import type { Stop } from "./walkSteps.ts";
import { createCompleteExitBlock, createStartBlock, createStoppedExitBlock, getYesNoEdges } from "./walkStepsDisabledTestHelpers.ts";

export function createCallBlock(id: string, calleeName: string, enabled: boolean | undefined): TestBlock {
    return { id, className: "Call", label: id, note: `call: ${calleeName}<br/>passes: repoFolder`, enabled };
}

// A called diagram that ends at once. It returns fixedList.
export function createReturningCalleeText(endClassName: string): string {
    const exitBlock: TestBlock = { id: "B_EXIT", className: endClassName, label: "End", note: "result: Ended<br/>returns: fixedList" };
    const startBlock: TestBlock = { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" };
    return buildDiagramText([startBlock, exitBlock], [["B_START", "B_EXIT"]]);
}

// A called diagram that stops at once and returns nothing.
export function createStoppedCalleeText(): string {
    const exitBlock: TestBlock = { id: "B_EXIT", className: "Exit-stopped", label: "End", note: "result: Stopped" };
    const startBlock: TestBlock = { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" };
    return buildDiagramText([startBlock, exitBlock], [["B_START", "B_EXIT"]]);
}

// The caller runs the Call blocks in order, then asks the last-call check.
export function createCallerText(callBlocks: TestBlock[]): string {
    const checkBlocks: TestBlock[] = [
        { id: "Q_CHECK", className: "Decision", label: "Complete?", note: "check: last 'call:' exited through its Exit-complete block" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
    ];
    const blocks = [createStartBlock(), ...callBlocks, ...checkBlocks, createCompleteExitBlock(), createStoppedExitBlock()];
    const edges: string[][] = [["B_START", callBlocks[0].id]];
    for (let index = 0; index < callBlocks.length - 1; index++)
        edges.push([callBlocks[index].id, callBlocks[index + 1].id]);
    edges.push([callBlocks[callBlocks.length - 1].id, "Q_CHECK"]);
    return buildDiagramText(blocks, [...edges, ...getYesNoEdges()]);
}

export interface CallWalkResult {
    stop: Stop;
    runFile: WalkState[];
    printedLines: string[];
}

export function createCallFolderWithFiles(files: Record<string, string>): { folder: string; callerPath: string } {
    const { folder, callerPath } = createCallFolder();
    for (const [fileName, text] of Object.entries(files))
        writeFileSync(join(folder, fileName), text);
    return { folder, callerPath };
}

export function walkRunFileWithPrintedLines(callerPath: string, heldValues: Record<string, string[]>): CallWalkResult {
    const runFile = createCallerRunFile(callerPath);
    Object.assign(runFile[0].savedValues, heldValues);
    const printedLines: string[] = [];
    const originalLog = console.log;
    console.log = (...words: unknown[]) => {
        printedLines.push(words.join(" "));
    };
    try {
        const stop = executeRunFileToStop(runFile);
        return { stop, runFile, printedLines };
    } finally {
        console.log = originalLog;
    }
}
