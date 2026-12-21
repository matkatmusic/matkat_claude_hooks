// test-helpers Builds small Python repos and walks debtRatchetRun.mmd on them.
import { join } from "node:path";
import { createGitFolder, executeWalker } from "./walkDiagramTestHelpers.ts";

export function buildPythonSourceText(functionCount: number): string {
    const lines: string[] = [];
    for (let index = 1; index <= functionCount; index++)
        lines.push(`def getValue${index}():`, `    return ${index}`, "", "");
    return lines.join("\n");
}

export function buildPythonTestFileText(moduleName: string): string {
    return `from ${moduleName} import getValue1\n\n\ndef test_value_is_one():\n    assert getValue1() == 1\n`;
}

// The walker starts in its own folder, so no run file lands in the repo that the walk checks.
export function executeDebtWalkStart(walkName: string, repo: string): { status: number | null; stdout: string; stderr: string; walkFolder: string } {
    const walkFolder = createGitFolder();
    // const diagramPath = join(import.meta.dirname, "debtRatchetRun.mmd");
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchetRun.mmd");
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${repo}`], walkFolder);
    return { ...run, walkFolder };
}

// The same walk with the new draft that uses run: and arg: lines.
export function executeArgFormWalkStart(walkName: string, repo: string): { status: number | null; stdout: string; stderr: string; walkFolder: string } {
    const walkFolder = createGitFolder();
    // const diagramPath = join(import.meta.dirname, "debtRatchetRunArgForm.mmd");
    const diagramPath = join(import.meta.dirname, "diagrams", "debtRatchetRunArgForm.mmd");
    const run = executeWalker(["start", diagramPath, walkName, `repoFolder=${repo}`], walkFolder);
    return { ...run, walkFolder };
}

export function executeDebtWalkNext(walkName: string, blockId: string, walkFolder: string): { status: number | null; stdout: string; stderr: string } {
    return executeWalker(["next", walkName, blockId], walkFolder);
}
