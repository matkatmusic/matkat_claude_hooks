// test-helpers Builds a caller diagram and a called diagram that both pass the diagram verifier.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDiagramText, buildPromptNote, createGitFolder, type TestBlock } from "./walkDiagramTestHelpers.ts";
import { createCallerText, getLastCallCheck } from "./verifyTestHelpers.ts";
import { createWalkState, type WalkState } from "./walkState.ts";

function createCalleeWorkBlocks(): TestBlock[] {
    return [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_INNER", className: "Agent-task", label: "Inner work", note: `${buildPromptNote("Inner work in {repoFolder}")}<br/>saves: fixedList` },
        { id: "B_MAKE", className: "Command", label: "Make", note: "run: bun lines.ts {fixedList}<br/>limit: 5<br/>saves: madeList" },
        { id: "Q_OK", className: "Decision", label: "Worked?", note: "ask: Did it work for {madeList}?" },
        { id: "Q_OK_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_OK_N", className: "No-path", label: "No" },
        { id: "Q_OK_NONE", className: "None-fit-path", label: "None of these fit" },
    ];
}

function createCalleeExitBlocks(): TestBlock[] {
    return [
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Made", note: "result: Made {fixedList}<br/>returns: fixedList" },
        { id: "B_EXIT_FAILED", className: "Exit-stopped", label: "Failed", note: "result: Failed {fixedList}<br/>returns: fixedList" },
        { id: "B_EXIT_NO_FIT", className: "Exit-stopped", label: "No fit", note: "result: No fit {noFitReason}<br/>returns: fixedList" },
    ];
}

// The agent saves fixedList. The command saves madeList, which the diagram does not return. The ask decides the exit.
export function buildCalleeDiagramText(): string {
    const blocks = [...createCalleeWorkBlocks(), ...createCalleeExitBlocks()];
    const edges = [
        ["B_START", "B_INNER"], ["B_INNER", "B_MAKE"], ["B_MAKE", "Q_OK"], ["Q_OK", "Q_OK_Y"], ["Q_OK", "Q_OK_N"], ["Q_OK", "Q_OK_NONE"],
        ["Q_OK_Y", "B_EXIT_COMPLETE"], ["Q_OK_N", "B_EXIT_FAILED"], ["Q_OK_NONE", "B_EXIT_NO_FIT"],
    ];
    return buildDiagramText(blocks, edges);
}

export function buildCallerDiagramText(): string {
    return createCallerText("passes: repoFolder", getLastCallCheck(), "callee.mmd");
}

// A git folder that holds caller.mmd, callee.mmd, and the small programs of the commands.
export function createCallFolder(): { folder: string; callerPath: string } {
    const folder = createGitFolder();
    writeFileSync(join(folder, "lines.ts"), "for (const word of process.argv.slice(2)) console.log(word);\n");
    writeFileSync(join(folder, "callee.mmd"), buildCalleeDiagramText());
    writeFileSync(join(folder, "caller.mmd"), buildCallerDiagramText());
    return { folder, callerPath: join(folder, "caller.mmd") };
}

export function createCallerRunFile(callerPath: string): WalkState[] {
    const callerState = createWalkState(callerPath, "B_START");
    callerState.savedValues.repoFolder = ["/r"];
    return [callerState];
}
