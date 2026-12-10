import { spawnSync } from "node:child_process";

export function readGitOutput(folder: string, args: string[]): string {
    const result = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed in ${folder}: ${result.stderr}`);
    return result.stdout;
}

export function findMainProjectFolder(projectRoot: string): string {
    const repositoryCheck = spawnSync("git", ["-C", projectRoot, "rev-parse", "--git-dir"], { encoding: "utf8" });
    if (repositoryCheck.status !== 0) {
        const isOutsideRepository = repositoryCheck.stderr.includes("not a git repository");
        if (isOutsideRepository)
            return projectRoot;
    }
    const worktreeList = readGitOutput(projectRoot, ["worktree", "list", "--porcelain"]);
    const firstLine = worktreeList.split("\n")[0]!;
    const mainEntry = firstLine.slice("worktree ".length);
    // A submodule lists its git data folder first: rev-parse turns that into the work folder.
    return readGitOutput(mainEntry, ["rev-parse", "--show-toplevel"]).trim();
}
