// Makes the worktree of a walk that starts with a repoFolder value.
import { spawnSync } from "node:child_process";
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export interface WalkWorktree {
    sourceRepo: string;
    sourceBranch: string;
    worktreePath: string;
}

function executeProgram(program: string, programArguments: string[]): string {
    const run = spawnSync(program, programArguments, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0)
        throw new Error(`${program} ${programArguments.join(" ")} failed: ${run.error?.message ?? run.stderr}`);
    return run.stdout.trimEnd();
}

function readGit(repoFolder: string, gitArguments: string[]): string {
    return executeProgram("git", ["-C", repoFolder, ...gitArguments]);
}

function validateTopFolder(repoFolder: string): void {
    const isTopFolder = readGit(repoFolder, ["rev-parse", "--show-toplevel"]) === realpathSync(repoFolder);
    // A submodule is walked as its own repo (ruling E8).
    // const isSubmodule = readGit(repoFolder, ["rev-parse", "--show-superproject-working-tree"]) !== "";
    // if (!isTopFolder || isSubmodule)
    if (!isTopFolder)
        throw new Error(`repoFolder must be the top folder of a repo: ${repoFolder}`);
}

function validateBranch(repoFolder: string): void {
    const isDetachedHead = readGit(repoFolder, ["rev-parse", "--abbrev-ref", "HEAD"]) === "HEAD";
    if (isDetachedHead)
        throw new Error(`Check out a branch in ${repoFolder} first. In a submodule, check out a branch in the submodule.`);
}

function isLinkedWorktree(repoFolder: string): boolean {
    const folders = readGit(repoFolder, ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"]).split("\n");
    return folders[0] !== folders[1];
}

function validateNoChangedFiles(repoFolder: string): void {
    const changedFiles = readGit(repoFolder, ["status", "--porcelain", "--untracked-files=no", "--ignore-submodules=untracked"]);
    if (changedFiles !== "")
        throw new Error(`Commit these files first, then start the walk again:\n${changedFiles}`);
}

function formatTimeStamp(now: Date): string {
    const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes()];
    const texts: string[] = [];
    for (const part of parts)
        texts.push(String(part).padStart(2, "0"));
    return `${texts.slice(0, 3).join("")}-${texts.slice(3).join("")}`;
}

function writeWorktreeRecord(made: WalkWorktree): void {
    const recordPath = join(made.worktreePath, ".claude_hooks", "diagramWalker", "worktree.json");
    mkdirSync(dirname(recordPath), { recursive: true });
    writeFileSync(recordPath, JSON.stringify(made, null, 2));
}

// Throws when a walk cannot start in the repo. false: the folder is a worktree already.
export function validateWalkRepo(repoFolder: string): boolean {
    validateTopFolder(repoFolder);
    if (isLinkedWorktree(repoFolder))
        return false;
    validateBranch(repoFolder);
    validateNoChangedFiles(repoFolder);
    return true;
}

// undefined: the walk runs in repoFolder itself.
export function createWalkWorktree(repoFolder: string, walkName: string, switchValue: string | undefined): WalkWorktree | undefined {
    if (switchValue === "off")
        return undefined;
    if (!validateWalkRepo(repoFolder))
        return undefined;
    const sourceRepo = realpathSync(repoFolder);
    const branchName = `walk-${basename(sourceRepo)}-${walkName}-${formatTimeStamp(new Date())}`;
    const output = executeProgram(join(import.meta.dirname, "..", "worktreeSetup", "newWorktree.sh"), [sourceRepo, branchName]);
    const made: WalkWorktree = { sourceRepo, sourceBranch: readGit(sourceRepo, ["rev-parse", "--abbrev-ref", "HEAD"]), worktreePath: output.split("\n").at(-1)! };
    writeWorktreeRecord(made);
    return made;
}
