import { execFileSync, spawnSync } from "node:child_process";
import type { ChatWork } from "./readChatWork.ts";

export function findRepoFolder(cwd: string): string | undefined {
    const result = spawnSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    if (result.status !== 0)
        return undefined;
    return result.stdout.trim();
}

function listSubmodulePaths(repoFolder: string): string[] {
    const output = execFileSync("git", ["-C", repoFolder, "submodule", "foreach", "--quiet", "--recursive", "echo $displaypath"], { encoding: "utf8" });
    const submodulePaths: string[] = [];
    for (const line of output.split("\n")) {
        if (line === "")
            continue;
        submodulePaths.push(line);
    }
    return submodulePaths;
}

interface Commit {
    fullHash: string;
    headerLine: string;
    files: string[];
}

interface FolderCommits {
    folder: string;
    heading: string;
    commits: Commit[];
}

function listNonEmptyLines(lines: string[]): string[] {
    const nonEmptyLines: string[] = [];
    for (const line of lines) {
        if (line !== "")
            nonEmptyLines.push(line);
    }
    return nonEmptyLines;
}

function listCommitsWithFiles(folder: string, sinceSeconds: number): Commit[] {
    const output = execFileSync("git", ["-C", folder, "-c", "core.quotePath=false", "log", "--all", `--since=@${sinceSeconds}`, "--name-only", "--format=%x01%H%ncommit %h %s"], { encoding: "utf8" });
    const commits: Commit[] = [];
    for (const record of output.split("\x01")) {
        if (record === "")
            continue;
        const [fullHash, headerLine, ...fileLines] = record.split("\n");
        const files = listNonEmptyLines(fileLines);
        commits.push({ fullHash, headerLine, files });
    }
    return commits;
}

export function listNewFolderCommits(repoFolder: string, sinceSeconds: number): FolderCommits[] {
    const folderCommits: FolderCommits[] = [];
    const repoCommits = listCommitsWithFiles(repoFolder, sinceSeconds);
    if (repoCommits.length > 0)
        folderCommits.push({ folder: repoFolder, heading: "", commits: repoCommits });
    for (const submodulePath of listSubmodulePaths(repoFolder)) {
        const folder = `${repoFolder}/${submodulePath}`;
        const submoduleCommits = listCommitsWithFiles(folder, sinceSeconds);
        if (submoduleCommits.length > 0)
            folderCommits.push({ folder, heading: `Submodule ${submodulePath}:\n`, commits: submoduleCommits });
    }
    return folderCommits;
}

function isCommitOfThisChat(commit: Commit, folder: string, chatWork: ChatWork): boolean {
    for (const hashWord of chatWork.commitHashWords) {
        const commitStartsWithHashWord = commit.fullHash.startsWith(hashWord);
        if (commitStartsWithHashWord)
            return true;
    }
    for (const file of commit.files) {
        const chatEditedFile = chatWork.editedFiles.has(`${folder}/${file}`);
        if (chatEditedFile)
            return true;
    }
    return false;
}

export function buildChatCommitsText(folderCommits: FolderCommits[], chatWork: ChatWork): string {
    const sections: string[] = [];
    for (const { folder, heading, commits } of folderCommits) {
        const keptTexts: string[] = [];
        for (const commit of commits) {
            const commitIsOfThisChat = isCommitOfThisChat(commit, folder, chatWork);
            if (commitIsOfThisChat)
                keptTexts.push([commit.headerLine, "", ...commit.files].join("\n"));
        }
        if (keptTexts.length > 0)
            sections.push(`${heading}${keptTexts.join("\n")}`);
    }
    return sections.join("\n\n");
}
