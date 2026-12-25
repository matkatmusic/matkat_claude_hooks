import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { findProjectRoot } from "./findProjectRoot.ts";
import { getPoolFolder } from "./pool/workFiles.ts";

// A walk worktree writes to the log of its source repo.
export function getWalkerLogPath(projectRoot: string): string {
    const recordPath = join(projectRoot, ".claude_hooks", "diagramWalker", "worktree.json");
    if (existsSync(recordPath))
        return join(getPoolFolder(JSON.parse(readFileSync(recordPath, "utf8")).sourceRepo), "walker.log");
    return join(getPoolFolder(projectRoot), "walker.log");
}

// The walker program sets the target. Code that a test calls directly has no log.
class WalkerLog {
    private static instance: WalkerLog | undefined = undefined;
    public target: { path: string; walkName: string } | undefined = undefined;

    private constructor() {}

    public static getInstance(): WalkerLog {
        if (WalkerLog.instance === undefined)
            WalkerLog.instance = new WalkerLog();
        return WalkerLog.instance;
    }
}

export function setWalkerLogTarget(path: string, walkName: string): void {
    WalkerLog.getInstance().target = { path, walkName };
}

export function readWalkerLogTarget() {
    return WalkerLog.getInstance().target;
}

// One append for each record, so the lines of chats that write at the same time do not mix.
export function appendWalkerLog(text: string): void {
    const target = WalkerLog.getInstance().target;
    if (target === undefined)
        return;
    const lineStart = `${new Date().toISOString()} ${target.walkName} `;
    const textWithoutLastBreak = text.replace(/\n$/, "");
    let record = "";
    for (const line of textWithoutLastBreak.split("\n"))
        record += `${lineStart}${line}\n`;
    appendFileSync(target.path, record);
}

export enum PasteKind {
    First = "paste",
    Resend = "resend",
    Exit = "exit",
}

// The pool runs in its own process, so it sets the log target here.
export function appendPastedTextToWalkerLog(projectRoot: string, walkName: string, pasteKind: PasteKind, chatName: string, text: string): void {
    // the same folder that the walker logs to
    const logPath = getWalkerLogPath(findProjectRoot(projectRoot));
    setWalkerLogTarget(logPath, walkName);
    mkdirSync(dirname(logPath), { recursive: true });
    let record = "";
    for (const line of text.split("\n"))
        record += `${pasteKind} to ${chatName}: ${line}\n`;
    appendWalkerLog(record);
}

function appendErrorToWalkerLog(error: Error): void {
    appendWalkerLog(`error: ${error.message}`);
}

export function initWalkerLog(projectRoot: string, walkName: string, callWords: string[]): void {
    const path = getWalkerLogPath(projectRoot);
    setWalkerLogTarget(path, walkName);
    mkdirSync(dirname(path), { recursive: true });
    appendWalkerLog(`call: ${callWords.join(" ")}`);
    // a monitor sees the error and does not catch it
    process.on("uncaughtExceptionMonitor", appendErrorToWalkerLog);
}
