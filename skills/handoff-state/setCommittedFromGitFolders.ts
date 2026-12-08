import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

export interface DoneItem {
    files?: string[];
    isCommitted?: boolean;
    error?: string;
}

function getNearestExistingFolder(path: string): string {
    let folder = dirname(path);
    let hasFolder = existsSync(folder);
    while (!hasFolder) {
        folder = dirname(folder);
        hasFolder = existsSync(folder);
    }
    return folder;
}

// a folder is checked from inside: the folder above a repository root is outside that repository
function getGitCheckTarget(path: string): { folder: string; pathspec: string } {
    const hasPath = existsSync(path);
    if (hasPath) {
        const isFolder = statSync(path).isDirectory();
        if (isFolder)
            return { folder: path, pathspec: "." };
    }
    const folder = getNearestExistingFolder(path);
    return { folder, pathspec: path.slice(folder.length + 1) };
}

function getFileCommitState(root: string, file: string): string {
    const path = resolve(root, file);
    // git cannot check its own ".git" folder: it fails, or it answers for another folder
    const isInsideGitFolder = path.split("/").includes(".git");
    if (isInsideGitFolder)
        return "outside a git repository";
    const { folder, pathspec } = getGitCheckTarget(path);
    const status = spawnSync("git", ["-C", folder, "status", "--porcelain", "--", pathspec], { encoding: "utf8" });
    if (status.status !== 0) {
        const isNotGitRepository = status.stderr.includes("not a git repository");
        if (isNotGitRepository)
            return "outside a git repository";
        throw new Error(`git status failed for ${path}: ${status.stderr}`);
    }
    return status.stdout === "" ? "committed" : "changed";
}

function setDoneItemCommittedFromFiles(root: string, doneItem: DoneItem, files: string[]): void {
    let isCommitted = true;
    for (const file of files) {
        const fileCommitState = getFileCommitState(root, file);
        if (fileCommitState === "outside a git repository")
            doneItem.error = "file is outside a git repository";
        if (fileCommitState !== "committed")
            isCommitted = false;
    }
    doneItem.isCommitted = isCommitted;
}

export function setDoneItemCommittedFromGit(root: string, doneItem: DoneItem): void {
    const files = doneItem.files;
    const hasFilesKey = files !== undefined;
    if (!hasFilesKey) {
        doneItem.isCommitted = false;
        doneItem.error = "no files in state reply from agent";
        return;
    }
    setDoneItemCommittedFromFiles(root, doneItem, files);
}
