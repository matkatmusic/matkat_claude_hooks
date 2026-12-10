#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
// WorktreeCreate: makes every worktree with newWorktree.sh so submodules are filled. Stdout must be only the path.

function getSetupScriptPath(): string {
    return fileURLToPath(new URL("../worktreeSetup/newWorktree.sh", import.meta.url));
}

function getNonBlankLines(text: string): string[] {
    const nonBlankLines: string[] = [];
    for (const line of text.split("\n")) {
        const isBlank = line.trim() === "";
        if (!isBlank)
            nonBlankLines.push(line);
    }
    return nonBlankLines;
}

export function executeSetupScript(repoFolder: string, branchName: string): string {
    const result = spawnSync(getSetupScriptPath(), [repoFolder, branchName], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
    });
    if (result.error) {
        throw result.error;
    }
    if (result.status !== 0) {
        throw new Error(`newWorktree.sh exited with status ${result.status}`);
    }
    const outputLines = getNonBlankLines(result.stdout);
    return outputLines[outputLines.length - 1];
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const worktreePath = executeSetupScript(input.cwd, input.name);
    console.log(worktreePath);
}

if (import.meta.main) {
    main();
}
