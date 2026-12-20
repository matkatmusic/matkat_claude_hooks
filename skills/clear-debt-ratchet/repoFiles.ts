// Reads git: the repo top of a folder, and the files of a repo.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";

export function readGitLines(folder: string, gitArguments: string[]): string[] {
    const run = spawnSync("git", gitArguments, { cwd: folder, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    const hasFailed = run.status !== 0;
    if (hasFailed)
        throw new Error(`git ${gitArguments.join(" ")} failed in ${folder}: ${run.stderr}`);
    const lines: string[] = [];
    for (const line of run.stdout.split("\n")) {
        const hasText = line !== "";
        if (hasText)
            lines.push(line);
    }
    return lines;
}

// The git top is the closest folder with ".git". No git call, because a rename run asks often.
function findGitTop(folder: string): string {
    // const repoRoot = readGitLines(folder, ["rev-parse", "--show-toplevel"])[0];
    let repoRoot = realpathSync.native(folder);
    let isGitTop = existsSync(resolve(repoRoot, ".git"));
    while (!isGitTop) {
        const parentFolder = dirname(repoRoot);
        const isDiskTop = parentFolder === repoRoot;
        if (isDiskTop)
            throw new Error(`No git repo holds ${folder}`);
        repoRoot = parentFolder;
        isGitTop = existsSync(resolve(repoRoot, ".git"));
    }
    return repoRoot;
}

export function readRepoRoot(folder: string, repoRoots: Map<string, string>): string {
    const knownRoot = repoRoots.get(folder);
    if (knownRoot !== undefined)
        return knownRoot;
    const repoRoot = findGitTop(folder);
    repoRoots.set(folder, repoRoot);
    return repoRoot;
}

function addFilesOfRoot(files: string[], root: string): void {
    const listArguments = ["-c", "core.quotePath=false", "ls-files", "--cached", "--others", "--exclude-standard"];
    const dependencyFolderPattern = /(^|\/)(node_modules|\.venv)\//;
    for (const line of readGitLines(root, listArguments)) {
        const isInDependencyFolder = dependencyFolderPattern.test(line);
        if (isInDependencyFolder)
            continue;
        const listedPath = resolve(root, line);
        const pathExists = existsSync(listedPath);
        if (!pathExists)
            continue;
        const isFile = lstatSync(listedPath).isFile();
        if (isFile)
            files.push(realpathSync.native(listedPath));
    }
}

// Every file of the repo and its submodules that git does not ignore, except files under node_modules or .venv.
export function listRepoFiles(repoRoot: string): string[] {
    const submodules = readGitLines(repoRoot, ["submodule", "foreach", "--quiet", "--recursive", "pwd"]);
    const files: string[] = [];
    for (const root of [repoRoot, ...submodules])
        addFilesOfRoot(files, root);
    return files;
}
