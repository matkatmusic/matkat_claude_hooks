#!/usr/bin/env bun
// Usage: bun listUncommittedChanges.ts <repoFolder>. Prints one line for each uncommitted or untracked path.
import { spawnSync } from "node:child_process";

export function listUncommittedChanges(repoFolder: string): string[] {
    const run = spawnSync("git", ["status", "--porcelain"], { cwd: repoFolder, encoding: "utf8" });
    if (run.status !== 0)
        throw new Error(run.stderr);
    const changeLines: string[] = [];
    for (const line of run.stdout.split("\n")) {
        if (line !== "")
            changeLines.push(line);
    }
    return changeLines;
}

function main(): void {
    const repoFolder = process.argv[2];
    if (repoFolder === undefined)
        throw new Error("Usage: bun listUncommittedChanges.ts <repoFolder>");
    for (const line of listUncommittedChanges(repoFolder))
        console.log(line);
}

if (import.meta.main)
    main();
