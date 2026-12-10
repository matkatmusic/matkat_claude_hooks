#!/usr/bin/env bun
// PostToolUse on Write|Edit|MultiEdit: blocks with the problem list of the mermaid editor checker for a .mmd file.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { getSetting } from "../shared/settings.ts";

export interface DiagramEditInput {
    settings?: Record<string, string>;
    tool_input: { file_path: string };
}

// Returns the problem list, or an empty string for a file that passes.
function collectDiagramProblems(checkerPath: string, filePath: string): string {
    const run = spawnSync("bun", [checkerPath, filePath], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
    if (run.status === 0)
        return "";
    if (run.status === 1) {
        // Bun also exits 1 for a crash, and then stdout is empty.
        const hasProblems = run.stdout.length > 0;
        if (hasProblems)
            return run.stdout;
    }
    throw new Error(`${checkerPath} failed: ${run.error?.message ?? run.stderr}`);
}

export function validateDiagramFile(input: DiagramEditInput): { decision: "block"; reason: string } | undefined {
    const filePath = input.tool_input.file_path;
    const isDiagram = filePath.endsWith(".mmd");
    if (!isDiagram)
        return undefined;
    const checkerPath = getSetting(input, "CLAUDE_HOOKS_CHECK_DIAGRAM_FILE_CHECKER_PATH");
    const problems = collectDiagramProblems(checkerPath, filePath);
    if (problems === "")
        return undefined;
    return { decision: "block", reason: `Repair these problems of ${filePath}:\n${problems}` };
}

function main(): void {
    const result = validateDiagramFile(JSON.parse(readFileSync(0, "utf8")));
    if (result !== undefined)
        console.log(JSON.stringify(result));
}

if (import.meta.main) {
    main();
}
