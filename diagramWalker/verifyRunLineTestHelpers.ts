// test-helpers Builds a small diagram with one Command block and checks it in a temporary folder.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDiagramText, buildPromptNote } from "./walkDiagramTestHelpers.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";
import { createVerifyFolder } from "./verifyTestHelpers.ts";

export function buildCommandDiagramText(commandNote: string, className: string = "Command"): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_RUN", className, label: "Run", note: commandNote },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_RUN"], ["B_RUN", "B_EXIT_COMPLETE"]]);
}

// The folder holds an empty file for each name, and an empty folder named sub.
export function createFolderWithFiles(fileNames: string[]): string {
    const folder = createVerifyFolder();
    for (const fileName of fileNames)
        writeFileSync(join(folder, fileName), "");
    mkdirSync(join(folder, "sub"));
    return folder;
}

export function listProblemsOfCommandNote(commandNote: string, fileNames: string[] = ["make.ts"], className: string = "Command"): string[] {
    const folder = createFolderWithFiles(fileNames);
    const diagramPath = join(folder, "diagram.mmd");
    writeFileSync(diagramPath, buildCommandDiagramText(commandNote, className));
    return validateDiagramGrammar(diagramPath).problems;
}

export function buildAgentThenCommandDiagramText(commandNote: string): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_FIX", className: "Agent-task", label: "Fix", note: `${buildPromptNote("Fix {repoFolder}")}<br/>saves: fixedList` },
        { id: "B_RUN", className: "Command", label: "Run", note: commandNote },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_FIX"], ["B_FIX", "B_RUN"], ["B_RUN", "B_EXIT_COMPLETE"]]);
}

export function listProblemsOfAgentThenCommand(commandNote: string): string[] {
    const folder = createFolderWithFiles(["make.ts"]);
    const diagramPath = join(folder, "diagram.mmd");
    writeFileSync(diagramPath, buildAgentThenCommandDiagramText(commandNote));
    return validateDiagramGrammar(diagramPath).problems;
}
