import { spawnSync } from "node:child_process";
import { findMainProjectFolder, readGitOutput } from "./mainProjectFolder.ts";

export enum CommitLookup {
    Found = "found",
    Ambiguous = "ambiguous",
    Missing = "missing",
}

export function isGitRepository(folder: string): boolean {
    const result = spawnSync("git", ["-C", folder, "rev-parse", "--git-dir"], { encoding: "utf8" });
    if (result.status === 0)
        return true;
    const isOutsideRepository = result.stderr.includes("not a git repository");
    if (isOutsideRepository)
        return false;
    throw new Error(`git rev-parse failed in ${folder}: ${result.stderr}`);
}

function listRepositoryFolders(folder: string): string[] {
    const submodules = readGitOutput(folder, ["submodule", "--quiet", "foreach", "--recursive", "pwd"]);
    const folders = [folder];
    for (const line of submodules.split("\n")) {
        if (line !== "")
            folders.push(line);
    }
    return folders;
}

function findCommitInFolder(folder: string, hash: string): CommitLookup {
    const result = spawnSync("git", ["-C", folder, "cat-file", "-e", `${hash}^{commit}`], { encoding: "utf8" });
    if (result.status === 0)
        return CommitLookup.Found;
    const isUnknownName = result.stderr.includes("Not a valid object name");
    if (!isUnknownName)
        throw new Error(`git cat-file failed in ${folder}: ${result.stderr}`);
    const isAmbiguous = result.stderr.includes("is ambiguous");
    if (isAmbiguous)
        return CommitLookup.Ambiguous;
    return CommitLookup.Missing;
}

function findCommitInFolders(folders: string[], hash: string): CommitLookup {
    let lookup = CommitLookup.Missing;
    for (const folder of folders) {
        const folderLookup = findCommitInFolder(folder, hash);
        if (folderLookup === CommitLookup.Found)
            return folderLookup;
        if (folderLookup === CommitLookup.Ambiguous)
            lookup = folderLookup;
    }
    return lookup;
}

export function findCommitProblem(hash: string, projectRoot: string): string | undefined {
    const mainFolder = findMainProjectFolder(projectRoot);
    const isRepository = isGitRepository(mainFolder);
    if (!isRepository)
        return "the project is not a git repository, so no commit can be checked";
    // a submodule of a linked worktree has its own commits, so the given root is searched too
    const folders = [...listRepositoryFolders(mainFolder), ...listRepositoryFolders(projectRoot)];
    const lookup = findCommitInFolders(folders, hash);
    if (lookup === CommitLookup.Found)
        return undefined;
    if (lookup === CommitLookup.Ambiguous)
        return "this short hash matches more than one commit: write a longer hash";
    return "no commit with this hash is in the project or its checked-out submodules";
}
