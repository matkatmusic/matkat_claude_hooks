// test-helpers
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function executeGit(folder: string, args: string[]): void {
    const result = spawnSync("git", ["-C", folder, "-c", "user.name=test", "-c", "user.email=test@test", ...args], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
}

export function createRepo(folder: string): void {
    mkdirSync(folder, { recursive: true });
    executeGit(folder, ["init", "-q"]);
}

export function writeAndCommitFile(repo: string, name: string): void {
    writeFileSync(`${repo}/${name}`, "committed\n");
    executeGit(repo, ["add", name]);
    executeGit(repo, ["commit", "-q", "-m", `add ${name}`]);
}

export interface DoneItem {
    item: string;
    files: string[];
    isCommitted: boolean;
    error?: string;
}

export interface HandoffState {
    version: number;
    sessionId: string;
    done: DoneItem[];
    createdTasks?: number[];
    finishedTasks?: number[];
}

export function getSessionId(): string {
    return "abcdef12-0000-0000-0000-000000000000";
}

export function writeTranscript(lines: object[]): void {
    const home = mkdtempSync(`${tmpdir()}/handoff-state-home-`);
    mkdirSync(`${home}/.claude/projects/some-project`, { recursive: true });
    const jsonLines: string[] = [];
    for (const line of lines)
        jsonLines.push(JSON.stringify(line));
    writeFileSync(`${home}/.claude/projects/some-project/${getSessionId()}.jsonl`, jsonLines.join("\n") + "\n");
    process.env.HOME = home;
}

export function createProject(): string {
    const root = mkdtempSync(`${tmpdir()}/handoff-state-`);
    createRepo(root);
    writeAndCommitFile(root, "a.ts");
    mkdirSync(`${root}/.idleState`);
    writeTranscript([]);
    return root;
}

export function writeStateFile(root: string, files: string[]): string {
    const path = `${root}/.idleState/2026-11-05-1000-abcdef12.json`;
    writeFileSync(path, JSON.stringify({ version: 2, sessionId: getSessionId(), done: [{ item: "the work", files, isCommitted: false }] }));
    return path;
}

export function readState(path: string): HandoffState {
    return JSON.parse(readFileSync(path, "utf8"));
}
