// test-helpers
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

class MadeRepoFolders {
    private static instance: MadeRepoFolders | undefined;
    public readonly folders: string[] = [];

    private constructor() {}

    public static getInstance(): MadeRepoFolders {
        if (!MadeRepoFolders.instance)
            MadeRepoFolders.instance = new MadeRepoFolders();
        return MadeRepoFolders.instance;
    }
}

function getHookPath(): string {
    return fileURLToPath(new URL("./worktreeCreate.ts", import.meta.url));
}

export function executeGit(folder: string, args: string[]): void {
    execFileSync("git", ["-C", folder, ...args], { stdio: "ignore" });
}

function createSubmoduleSourceFolder(): string {
    const sourceFolder = mkdtempSync(join(tmpdir(), "wtCreateSource"));
    MadeRepoFolders.getInstance().folders.push(sourceFolder);
    execFileSync("git", ["init", "-q", sourceFolder]);
    executeGit(sourceFolder, ["config", "user.email", "t@t.t"]);
    executeGit(sourceFolder, ["config", "user.name", "t"]);
    execFileSync("touch", [join(sourceFolder, "inside.txt")]);
    executeGit(sourceFolder, ["add", "inside.txt"]);
    executeGit(sourceFolder, ["commit", "-q", "-m", "first"]);
    return sourceFolder;
}

export function createRepoWithSubmodule(): string {
    const submoduleSourceFolder = createSubmoduleSourceFolder();
    const repoFolder = mkdtempSync(join(tmpdir(), "wtCreateRepo"));
    MadeRepoFolders.getInstance().folders.push(repoFolder);
    execFileSync("git", ["init", "-q", repoFolder]);
    executeGit(repoFolder, ["config", "user.email", "t@t.t"]);
    executeGit(repoFolder, ["config", "user.name", "t"]);
    executeGit(repoFolder, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", submoduleSourceFolder, "sub"]);
    executeGit(repoFolder, ["commit", "-q", "-m", "add submodule"]);
    return repoFolder;
}

export function executeCreateHook(repoFolder: string, branchName: string) {
    const input = JSON.stringify({ hook_event_name: "WorktreeCreate", cwd: repoFolder, name: branchName });
    return spawnSync("bun", [getHookPath()], { input, encoding: "utf8" });
}

export function removeMadeRepoFolders(): void {
    for (const madeFolder of MadeRepoFolders.getInstance().folders) {
        rmSync(join(homedir(), "Programming", `${basename(madeFolder)}-worktrees`), { recursive: true, force: true });
        rmSync(madeFolder, { recursive: true, force: true });
    }
}
