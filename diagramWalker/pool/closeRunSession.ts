#!/usr/bin/env bun
// Usage: bun closeRunSession.ts <repoFolder> <sessionName>. Closes the run session after the walk writes its end line.
import { readFileSync } from "node:fs";
import { closeTmuxSession } from "../../skills/clear-debt-ratchet/debtTmux.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { findProjectRoot } from "../findProjectRoot.ts";
import { formatShellWord } from "../formatShellWord.ts";
import { getWalkerLogPath } from "../walkerLog.ts";
import { listHelperPanes } from "./helperPanes.ts";

function getWaitSeconds(): number {
    return 60;
}

function isRunSession(sessionName: string): boolean {
    const showCommand = ["tmux", "show-options", "-qv", "-t", `=${sessionName}:`, "@debt_run"];
    return tmux_lib.run(showCommand, { capture_output: true, text: true, check: true }).stdout.trim() === "1";
}

// The walker writes its end line after this program returns, so the waiter runs under the tmux server.
function launchWaiter(repoFolder: string, sessionName: string): void {
    const logPath = getWalkerLogPath(findProjectRoot(repoFolder));
    const logOffset = readFileSync(logPath).length;
    const words = ["bun", import.meta.filename, "wait", repoFolder, sessionName, String(logOffset), String(getWaitSeconds())];
    const shellWords: string[] = [];
    for (const word of words)
        shellWords.push(formatShellWord(word));
    const shellLine = `${shellWords.join(" ")} >> ${formatShellWord(logPath)} 2>&1`;
    tmux_lib.run(["tmux", "run-shell", "-b", shellLine], { capture_output: true, text: true, check: true });
}

function isEndLineWritten(repoFolder: string, logOffset: number): boolean {
    const logBytes = readFileSync(getWalkerLogPath(findProjectRoot(repoFolder)));
    const newBytes = logBytes.subarray(logOffset);
    return / end: complete$/m.test(newBytes.toString());
}

function waitForEndAndClose(repoFolder: string, sessionName: string, logOffset: number, waitSeconds: number): void {
    const deadline = Date.now() + waitSeconds * 1000;
    let keptReason = "no end line";
    while (Date.now() < deadline) {
        if (isEndLineWritten(repoFolder, logOffset)) {
            keptReason = "a helper pane is left";
            if (listHelperPanes(sessionName).length === 0) {
                console.log(`closing session ${sessionName}`);
                return closeTmuxSession(undefined, sessionName);
            }
        }
        Bun.sleepSync(200);
    }
    console.log(`session kept: ${keptReason}`);
}

function main(): void {
    const programArguments = process.argv.slice(2);
    if (programArguments[0] === "wait") {
        const [, repoFolder, sessionName, logOffset, waitSeconds] = programArguments;
        return waitForEndAndClose(repoFolder, sessionName, Number(logOffset), Number(waitSeconds));
    }
    const [repoFolder, sessionName] = programArguments;
    if (sessionName === undefined)
        throw new Error("Usage: bun closeRunSession.ts <repoFolder> <sessionName>");
    if (!isRunSession(sessionName))
        return console.log(`session kept: ${sessionName} has no @debt_run mark`);
    launchWaiter(repoFolder, sessionName);
}

if (import.meta.main)
    main();
