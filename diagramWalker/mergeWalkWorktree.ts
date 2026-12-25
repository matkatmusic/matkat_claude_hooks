#!/usr/bin/env bun
// Usage: mergeWalkWorktree.ts <worktreePath>. Commits the walk worktree and merges it into the source branch.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { WalkWorktree } from "./walkWorktree.ts";

function executeGit(repoFolder: string, gitArguments: string[]): string {
    const run = spawnSync("git", ["-C", repoFolder, ...gitArguments], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    // git prints conflicts and "nothing to commit" on stdout
    if (run.status !== 0)
        throw new Error(`git -C ${repoFolder} ${gitArguments.join(" ")} failed: ${run.error?.message ?? run.stdout + run.stderr}`);
    return run.stdout.trimEnd();
}

function validateSource(record: WalkWorktree): void {
    const branch = executeGit(record.sourceRepo, ["rev-parse", "--abbrev-ref", "HEAD"]);
    if (branch !== record.sourceBranch)
        throw new Error(`${record.sourceRepo} is on ${branch}, not on ${record.sourceBranch}`);
    const changedFiles = executeGit(record.sourceRepo, ["status", "--porcelain", "--untracked-files=no", "--ignore-submodules=untracked"]);
    if (changedFiles !== "")
        throw new Error(`Commit these files of ${record.sourceRepo} first:\n${changedFiles}`);
}

// A submodule where the only change is a .claude_hooks folder has no work of the walk.
function containsWalkWork(submoduleFolder: string): boolean {
    return executeGit(submoduleFolder, ["status", "--porcelain", "--untracked-files=all", "--", ".", ":(exclude,glob)**/.claude_hooks/**"]) !== "";
}

function listUncommittedSubmodules(worktreePath: string): string[] {
    const changed: string[] = [];
    for (const line of executeGit(worktreePath, ["status", "--porcelain=v2", "--ignore-submodules=none"]).split("\n")) {
        const fields = line.split(" ");
        const submoduleState = fields[2] ?? "";
        if (!submoduleState.startsWith("S"))
            continue;
        const path = fields.slice(8).join(" ");
        const isHookFolderOnly = submoduleState === "S..U" && !containsWalkWork(join(worktreePath, path));
        if (isHookFolderOnly)
            continue;
        changed.push(path);
    }
    return changed;
}

// commits that the walk branch already holds
function listCommittedSubmodules(worktreePath: string, sourceBranch: string): string[] {
    const changed: string[] = [];
    for (const line of executeGit(worktreePath, ["diff", "--raw", "--ignore-submodules=none", `${sourceBranch}...HEAD`]).split("\n")) {
        const [change, path] = line.split("\t");
        if (change.includes("160000"))
            changed.push(path);
    }
    return changed;
}

function listChangedSubmodules(worktreePath: string, sourceBranch: string): string[] {
    const uncommitted = listUncommittedSubmodules(worktreePath);
    const committed = listCommittedSubmodules(worktreePath, sourceBranch);
    return [...new Set([...uncommitted, ...committed])].sort();
}

// The branch is walk-<repo name>-<walk name>-<yyyymmdd-hhmm> (walkWorktree.ts).
function getWalkName(branch: string, sourceRepo: string): string {
    return branch.slice(`walk-${basename(sourceRepo)}-`.length).replace(/-\d{8}-\d{4}$/, "");
}

function isLeftOut(path: string): boolean {
    if (path === ".venv")
        return true;
    return path.split("/").includes(".claude_hooks");
}

// All changes of tracked files, and each untracked file that is not .venv or in .claude_hooks.
function addWalkChanges(worktreePath: string): void {
    executeGit(worktreePath, ["add", "-u"]);
    const untrackedFiles: string[] = [];
    for (const path of executeGit(worktreePath, ["ls-files", "-z", "--others", "--exclude-standard"]).split("\0")) {
        if (path === "")
            continue;
        if (!isLeftOut(path))
            untrackedFiles.push(path);
    }
    if (untrackedFiles.length > 0)
        executeGit(worktreePath, ["add", "--", ...untrackedFiles]);
}

function createWalkCommit(worktreePath: string, branch: string, sourceRepo: string): void {
    addWalkChanges(worktreePath);
    const stagedFiles = executeGit(worktreePath, ["diff", "--cached", "--name-only"]);
    if (stagedFiles !== "")
        executeGit(worktreePath, ["commit", "-q", "-m", `walk ${getWalkName(branch, sourceRepo)}: debt fixes`]);
}

export function mergeWalkWorktree(worktreePath: string): void {
    const record: WalkWorktree = JSON.parse(readFileSync(join(worktreePath, ".claude_hooks", "diagramWalker", "worktree.json"), "utf8"));
    validateSource(record);
    const submodules = listChangedSubmodules(worktreePath, record.sourceBranch);
    if (submodules.length > 0)
        throw new Error(`This program does not merge a changed submodule. Merge each one by hand: ${submodules.join(", ")}`);
    const branch = executeGit(worktreePath, ["rev-parse", "--abbrev-ref", "HEAD"]);
    createWalkCommit(worktreePath, branch, record.sourceRepo);
    const newCommitCount = executeGit(record.sourceRepo, ["rev-list", "--count", `HEAD..${branch}`]);
    if (newCommitCount === "0")
        return console.log("nothing to merge");
    executeGit(record.sourceRepo, ["merge", "--no-ff", "--no-edit", branch]);
}

function main(): void {
    mergeWalkWorktree(process.argv[2]);
}

if (import.meta.main)
    main();
