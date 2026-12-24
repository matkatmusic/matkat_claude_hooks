#!/usr/bin/env bun
// Usage: bun openWalkerLogPane.ts <sessionName> <repoFolder>. Empties the walker log and follows it in a window of the run session.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { wrapShellWord } from "../../claude-tmux/shared/chatSwap.ts";
import { findProjectRoot } from "../../diagramWalker/findProjectRoot.ts";
import { getWalkerLogPath } from "../../diagramWalker/walkerLog.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";

// A window of its own: a split makes the chat pane small, and a small pane can lose a sent message.
export function openWalkerLogPane(sessionName: string, repoFolder: string): void {
    const logPath = getWalkerLogPath(findProjectRoot(repoFolder));
    mkdirSync(dirname(logPath), { recursive: true });
    writeFileSync(logPath, "");
    const newWindowCommand = ["tmux", "new-window", "-d", "-t", `=${sessionName}:`, "-n", "walker-log", `tail -F ${wrapShellWord(logPath)}`];
    tmux_lib.run(newWindowCommand, { capture_output: true, text: true, check: true });
    // closeRunSession.ts closes only a session with this mark
    tmux_lib.run(["tmux", "set-option", "-t", `=${sessionName}:`, "@debt_run", "1"], { capture_output: true, text: true, check: true });
}

function main(): void {
    const [sessionName, repoFolder] = process.argv.slice(2);
    if (repoFolder === undefined)
        throw new Error("Usage: bun openWalkerLogPane.ts <sessionName> <repoFolder>");
    openWalkerLogPane(sessionName, repoFolder);
}

if (import.meta.main)
    main();
