// test-helpers
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createTmuxFolder } from "./tmuxFolders.ts";

export function executeGitInSubmoduleRepo(folder: string, args: string[]): void {
    const settings = ["protocol.file.allow=always", "user.name=t", "user.email=t@t", "commit.gpgsign=false", "core.hooksPath=/dev/null"];
    const settingArgs: string[] = [];
    for (const setting of settings)
        settingArgs.push("-c", setting);
    execFileSync("git", [...settingArgs, ...args], { cwd: folder, stdio: "pipe" });
}

function createCommitOfAll(repo: string): void {
    executeGitInSubmoduleRepo(repo, ["add", "-A"]);
    executeGitInSubmoduleRepo(repo, ["commit", "-q", "--allow-empty", "-m", "fixture"]);
}

// The space in the folder name shows that the test commands quote the path.
export function createSubmoduleSource(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/submodule tests-`));
    executeGitInSubmoduleRepo(repo, ["init", "-q"]);
    for (const [name, text] of Object.entries(files))
        writeFileSync(`${repo}/${name}`, text);
    createCommitOfAll(repo);
    return repo;
}

export function addSubmoduleFolder(repo: string, source: string, name: string): void {
    executeGitInSubmoduleRepo(repo, ["submodule", "add", "-q", source, name]);
    executeGitInSubmoduleRepo(repo, ["submodule", "update", "-q", "--init", "--recursive"]);
    createCommitOfAll(repo);
}

export function formatPackageText(testScript: string): string {
    return JSON.stringify({ scripts: { test: testScript } });
}

export function executeShellLine(line: string, folder: string): number | null {
    return spawnSync("sh", ["-c", line], { cwd: folder, stdio: "pipe" }).status;
}

// The program as the end step of the loop runs it: in the project folder, with no argument.
export function executeCloseProgram(repo: string): string {
    return execFileSync("bun", [`${import.meta.dirname}/tmuxFolders.ts`], { cwd: repo, encoding: "utf8", stdio: "pipe" });
}

export function createRepoWithChangedSubmodule(packageText: string): string {
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, createSubmoduleSource({ "package.json": packageText }), "lib");
    writeFileSync(`${repo}/lib/new.ts`, "");
    return repo;
}

export function readTmuxFolder(testStepLines: string[]): string {
    return /TMUX_TMPDIR=(\S+)/.exec(testStepLines[1])![1];
}

// -S names the socket, so no test can reach the server of the user.
function executeTmuxOnSocket(folder: string, name: string, args: string[]): string {
    const socketPath = `${folder}/tmux-${process.getuid!()}/${name}`;
    return execFileSync("tmux", ["-S", socketPath, ...args], { stdio: "pipe", encoding: "utf8" });
}

export function readTmuxServerId(folder: string, name = "default"): number {
    return Number(executeTmuxOnSocket(folder, name, ["display-message", "-p", "#{pid}"]));
}

// A run that stopped before its close step leaves this: a listed folder with a live server.
export function createTmuxFolderWithServer(repo: string): { folder: string; serverId: number } {
    const folder = createTmuxFolder(repo);
    executeShellLine(`env -u TMUX -u TMUX_PANE -C ${folder} TMUX_TMPDIR=${folder} tmux new-session -d -s left`, repo);
    return { folder, serverId: readTmuxServerId(folder) };
}

export function containsProcess(processId: number): boolean {
    return spawnSync("ps", ["-p", String(processId)]).status === 0;
}
