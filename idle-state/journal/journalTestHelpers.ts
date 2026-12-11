// test-helpers
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildJournalAdditions } from "./addJournalFromState.ts";
import type { HandoffJournalEntry, HandoffState, JournalAddition } from "./journalTypes.ts";

export function getSessionId(): string {
    return "abcdef12-0000-0000-0000-000000000000";
}

export function createFolder(): string {
    const folder = mkdtempSync(join(tmpdir(), "journal-from-state-"));
    return realpathSync(folder);
}

function executeGit(folder: string, args: string[]): void {
    const settings = ["-c", "user.name=test", "-c", "user.email=test@test", "-c", "protocol.file.allow=always"];
    const result = spawnSync("git", ["-C", folder, ...settings, ...args], { encoding: "utf8" });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
}

export function createRepo(): string {
    const repo = createFolder();
    executeGit(repo, ["init", "-q"]);
    executeGit(repo, ["commit", "-q", "--allow-empty", "-m", "first"]);
    return repo;
}

export function createWorktree(repo: string): string {
    const parent = createFolder();
    const worktree = join(parent, "tree");
    executeGit(repo, ["worktree", "add", "-q", "-b", "side", worktree]);
    return worktree;
}

export function createSubmodule(parent: string): string {
    const source = createRepo();
    executeGit(parent, ["submodule", "--quiet", "add", source, "lib"]);
    return join(parent, "lib");
}

export function createTimestamp(day: number, hour: number, minute: number): string {
    const moment = new Date(2030, 0, day, hour, minute);
    return moment.toISOString();
}

export function createTitleLine(customTitle: string): object {
    return { type: "custom-title", customTitle, sessionId: getSessionId() };
}

export function createTypedPromptLine(timestamp: string, content: unknown): object {
    return { type: "user", timestamp, origin: { kind: "human" }, message: { role: "user", content } };
}

export function createQueuedPromptLine(timestamp: string, prompt: string): object {
    return { type: "attachment", timestamp, attachment: { type: "queued_command", prompt, origin: { kind: "human" } } };
}

export function createCrossSessionLine(timestamp: string, body: string): object {
    const content = `Another Claude session sent a message:\n<cross-session-message from="uds:/a">\n${body}\n</cross-session-message>`;
    return { type: "user", isMeta: true, timestamp, origin: { kind: "peer", body }, message: { role: "user", content } };
}

export function createQueuedCrossSessionLine(timestamp: string, body: string): object {
    const prompt = `<cross-session-message from="uds:/a">\n${body}\n</cross-session-message>`;
    return { type: "attachment", timestamp, attachment: { type: "queued_command", prompt, origin: { kind: "peer", body } } };
}

export function createEntry(promptStart: string): HandoffJournalEntry {
    return { promptStart, sentence: "Did a thing.", kind: "work", proof: "abc1234" };
}

export function createState(promptStarts: string[]): HandoffState {
    const journal: HandoffJournalEntry[] = [];
    for (const promptStart of promptStarts)
        journal.push(createEntry(promptStart));
    return { sessionId: getSessionId(), journal };
}

export function buildLogText(lines: object[]): string {
    let logText = "";
    for (const line of lines)
        logText += JSON.stringify(line) + "\n";
    return logText;
}

export function buildAdditions(lines: object[], promptStarts: string[]): JournalAddition[] {
    const state = createState(promptStarts);
    const logText = buildLogText(lines);
    return buildJournalAdditions(state, logText);
}

export function getFirstItemTime(lines: object[], promptStart: string): string {
    const additions = buildAdditions([createTitleLine("my chat"), ...lines], [promptStart]);
    return additions[0]!.session.items[0]!.time;
}

export function createTwoDateLog(): object[] {
    return [
        createTitleLine("my chat"),
        createTypedPromptLine(createTimestamp(1, 23, 50), "late work"),
        createTypedPromptLine(createTimestamp(2, 0, 20), "early work"),
    ];
}

export function createLocalLine(content: string): object {
    return { type: "user", timestamp: createTimestamp(1, 9, 0), rowSource: "local", message: { role: "user", content } };
}

export function createPermissionsCommandText(): string {
    return "<command-name>/permissions</command-name>\n            <command-message>permissions</command-message>\n            <command-args></command-args>";
}
