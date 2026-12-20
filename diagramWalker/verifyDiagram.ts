#!/usr/bin/env bun
// Command line: bun verifyDiagram.ts <file.mmd>. Runs checkDiagram.ts of the mermaid editor, then the grammar rules.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { getDispatcherDirectory, getSetting, getValues, readSettings } from "../shared/settings.ts";
import { validateDiagramGrammar } from "./verifyDiagramGrammar.ts";

export interface VerificationOutput {
    lines: string[];
    exitCode: number;
}

// Gives the problem lines of the editor checker, or an empty list for a file that passes.
function collectEditorProblems(checkerPath: string, filePath: string): string[] {
    const run = spawnSync("bun", [checkerPath, filePath], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    if (run.status === 0)
        return [];
    const hasProblemText = run.stdout.trim().length > 0;
    if (run.status === 1 && hasProblemText)
        return run.stdout.trim().split("\n");
    throw new Error(`${checkerPath} failed: ${run.error?.message ?? run.stderr}`);
}

export function executeDiagramVerification(filePath: string, checkerPath: string): VerificationOutput {
    const absolutePath = resolve(filePath);
    const editorProblems = collectEditorProblems(checkerPath, absolutePath);
    const grammarResult = validateDiagramGrammar(absolutePath);
    const problems = [...editorProblems, ...grammarResult.problems];
    if (problems.length > 0)
        return { lines: problems, exitCode: 1 };
    const warningLines: string[] = [];
    for (const warning of grammarResult.warnings)
        warningLines.push(`Warning: ${warning}`);
    return { lines: [...warningLines, `OK ${absolutePath}`], exitCode: 0 };
}

function readCheckerPath(): string {
    const values = getValues(readSettings(getDispatcherDirectory()), "checkDiagramFile");
    return getSetting({ settings: values }, "CLAUDE_HOOKS_CHECK_DIAGRAM_FILE_CHECKER_PATH");
}

function main(): void {
    const filePath = process.argv[2];
    if (filePath === undefined)
        throw new Error("Usage: bun verifyDiagram.ts <file.mmd>");
    const output = executeDiagramVerification(filePath, readCheckerPath());
    console.log(output.lines.join("\n"));
    process.exitCode = output.exitCode;
}

if (import.meta.main)
    main();
