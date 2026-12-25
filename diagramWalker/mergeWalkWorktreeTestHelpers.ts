// test-helpers Temp walk worktrees for the merge program tests.
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { executeGit } from "../worktreeSetup/newWorktreeTestHelpers.ts";
import { createWalkWorktree, type WalkWorktree } from "./walkWorktree.ts";
import { createRepo } from "./walkWorktreeTestHelpers.ts";

export function getGitOutput(folder: string, gitArguments: string[]): string {
    return spawnSync("git", ["-C", folder, ...gitArguments], { encoding: "utf8" }).stdout.trim();
}

export function createWalk(repoDir: string = createRepo()): WalkWorktree {
    return createWalkWorktree(repoDir, "walk1", undefined)!;
}

export function createWalkWithOneNewFile(): WalkWorktree {
    const made = createWalk();
    writeFileSync(`${made.worktreePath}/new.txt`, "new\n");
    return made;
}

export function createWalkWithConflict(): WalkWorktree {
    const made = createWalk();
    writeFileSync(`${made.worktreePath}/file.txt`, "from the walk\n");
    writeFileSync(`${made.sourceRepo}/file.txt`, "from the user\n");
    executeGit(made.sourceRepo, ["commit", "-q", "-am", "user change"]);
    return made;
}

// The repo does not ignore .venv or .claude_hooks.
export function createWalkWithVenvLinkAndHookFolder(): WalkWorktree {
    const made = createWalkWithOneNewFile();
    symlinkSync(tmpdir(), `${made.worktreePath}/.venv`);
    mkdirSync(`${made.worktreePath}/sub/.claude_hooks`, { recursive: true });
    writeFileSync(`${made.worktreePath}/sub/.claude_hooks/log.txt`, "log\n");
    return made;
}

export function createWalkWithIgnoredVenvAndHookFolder(): WalkWorktree {
    const repoDir = createRepo();
    writeFileSync(`${repoDir}/.gitignore`, ".venv\n.claude_hooks/\n");
    executeGit(repoDir, ["add", ".gitignore"]);
    executeGit(repoDir, ["commit", "-q", "-m", "ignore"]);
    const made = createWalk(repoDir);
    writeFileSync(`${made.worktreePath}/new.txt`, "new\n");
    symlinkSync(tmpdir(), `${made.worktreePath}/.venv`);
    return made;
}

export function createWalkThatCommittedItsChange(): WalkWorktree {
    const made = createWalkWithOneNewFile();
    executeGit(made.worktreePath, ["add", "new.txt"]);
    executeGit(made.worktreePath, ["commit", "-q", "-m", "walk commit"]);
    return made;
}

export function createWalkThatChangedATrackedHookFile(): WalkWorktree {
    const repoDir = createRepo();
    mkdirSync(`${repoDir}/.claude_hooks`);
    writeFileSync(`${repoDir}/.claude_hooks/tracked.json`, "[]\n");
    executeGit(repoDir, ["add", ".claude_hooks/tracked.json"]);
    executeGit(repoDir, ["commit", "-q", "-m", "hook file"]);
    const made = createWalk(repoDir);
    writeFileSync(`${made.worktreePath}/.claude_hooks/tracked.json`, "[1]\n");
    writeFileSync(`${made.worktreePath}/.claude_hooks/untracked.json`, "[]\n");
    return made;
}

export function executeMergeProgram(worktreePath: string) {
    return spawnSync("bun", [`${import.meta.dirname}/mergeWalkWorktree.ts`, worktreePath], { encoding: "utf8" });
}

function addSubmodule(repoDir: string, name: string): void {
    executeGit(repoDir, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", createRepo(), name]);
}

export function createWalkWithSubmodules(names: string[]): WalkWorktree {
    const repoDir = createRepo();
    for (const name of names)
        addSubmodule(repoDir, name);
    executeGit(repoDir, ["commit", "-q", "-am", "submodules"]);
    return createWalk(repoDir);
}

export function modifySubmoduleFile(made: WalkWorktree, name: string): void {
    appendFileSync(`${made.worktreePath}/${name}/file.txt`, "changed\n");
}

export function addSubmoduleFile(made: WalkWorktree, path: string): void {
    mkdirSync(dirname(`${made.worktreePath}/${path}`), { recursive: true });
    writeFileSync(`${made.worktreePath}/${path}`, "new\n");
}

export function createSubmoduleCommit(made: WalkWorktree, name: string): void {
    modifySubmoduleFile(made, name);
    executeGit(`${made.worktreePath}/${name}`, ["commit", "-q", "-am", "walk change"]);
}

export function addBareRemote(repoDir: string): string {
    const remote = mkdtempSync(`${tmpdir()}/merge-remote-`);
    executeGit(remote, ["init", "-q", "--bare"]);
    executeGit(repoDir, ["remote", "add", "origin", remote]);
    executeGit(repoDir, ["push", "-q", "-u", "origin", "main"]);
    function removeRemote(): void {
        spawnSync("rm", ["-rf", remote]);
    }
    process.once("exit", removeRemote);
    return remote;
}
