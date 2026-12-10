import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { wrapShellWord } from "../shared/chatSwap.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { readTmuxOutput } from "./singleChatTracker.ts";

export interface SingleChatSwapRecord { newChatName: string; newPane: string; isNewChatReady: boolean }

export function parseSingleChatArguments(args: string[], defaultModel: string): { name: string; model: string; helperCount: number } {
    const parsed = parseArgs({
        args,
        options: { name: { type: "string" }, model: { type: "string", default: defaultModel }, numHelpers: { type: "string", default: "2" } },
    });
    const name = parsed.values.name;
    if (name === undefined)
        throw new Error('claude-tmux needs --name "NAME"');
    const isWholeNumber = /^\d+$/.test(parsed.values.numHelpers);
    if (!isWholeNumber)
        throw new Error(`--numHelpers needs a whole number of 0 or more, but got "${parsed.values.numHelpers}"`);
    return { name, model: parsed.values.model, helperCount: Number(parsed.values.numHelpers) };
}

export function buildSingleChatName(name: string, chatNumber: number): string {
    return `${name} ${chatNumber}`;
}

export function buildSingleChatEnvironmentFlags(name: string, chatNumber: number, model: string, workDirectory: string, swapPercent: string): string[] {
    const environmentFlags = [
        "-e", `CLAUDE_TMUX_NAME=${name}`,
        "-e", `CLAUDE_TMUX_CHAT_NUMBER=${chatNumber}`,
        "-e", `CLAUDE_TMUX_MODEL=${model}`,
        "-e", `CLAUDE_TMUX_WORK_DIRECTORY=${workDirectory}`,
    ];
    const hasSwapPercent = swapPercent !== "";
    if (hasSwapPercent)
        environmentFlags.push("-e", `CLAUDE_TMUX_SWAP_PERCENT=${swapPercent}`);
    return environmentFlags;
}

export function removeSingleChatEnvironmentFromSession(pane: string, environmentFlags: string[]): void {
    for (const environmentFlag of environmentFlags) {
        if (environmentFlag !== "-e") {
            const variableName = environmentFlag.slice(0, environmentFlag.indexOf("="));
            readTmuxOutput(["set-environment", "-t", pane, "-r", variableName]);
        }
    }
}

export function buildSingleChatPaneCommand(chatName: string, model: string, startingText: string): string {
    let claudeCommand = `claude --name ${wrapShellWord(chatName)} --model ${wrapShellWord(model)}`;
    if (startingText !== "")
        claudeCommand += ` -- ${wrapShellWord(startingText)}`;
    return `zsh -ic ${wrapShellWord(claudeCommand)}`;
}

export function isTmuxSessionNameTaken(sessionName: string): boolean {
    // tmux has-session -t NAME matches name prefixes and reads dots as pane separators, so compare listed names.
    const listSessionsResult = tmux_lib.run(["tmux", "list-sessions", "-F", "#{session_name}"], { capture_output: true, text: true, check: false });
    if (listSessionsResult.returncode !== 0)
        return false;
    const sessionNames = listSessionsResult.stdout.split("\n");
    for (const listedSessionName of sessionNames) {
        if (listedSessionName === sessionName)
            return true;
    }
    return false;
}

export function buildSwapRecordPath(stateDirectory: string, oldSessionId: string): string {
    return `${stateDirectory}/claude-tmux/${oldSessionId}.json`;
}

export function writeSwapRecord(swapRecordPath: string, swapRecord: SingleChatSwapRecord): void {
    mkdirSync(dirname(swapRecordPath), { recursive: true });
    writeFileSync(swapRecordPath, JSON.stringify(swapRecord, null, 2));
}

export function readSwapRecord(swapRecordPath: string): SingleChatSwapRecord {
    return JSON.parse(readFileSync(swapRecordPath, "utf8"));
}

export function getSwapFailedAction(swapRecord: SingleChatSwapRecord | undefined): "undoSwap" | "closeNewChatAndUndoSwap" | "keepNewChat" {
    if (swapRecord === undefined)
        return "undoSwap";
    if (swapRecord.isNewChatReady)
        return "keepNewChat";
    if (swapRecord.newPane === "")
        return "undoSwap";
    return "closeNewChatAndUndoSwap";
}

export function buildSavedChatValuesPath(dispatcherDirectory: string, sessionId: string): string {
    return `${dispatcherDirectory}/claude-tmux-chats/${sessionId}.json`;
}

// The context-exit mod reads this file after a resume, because a resumed chat has no CLAUDE_TMUX_* values.
export function writeSavedChatValues(savedValuesPath: string, environment: NodeJS.ProcessEnv): void {
    const { CLAUDE_TMUX_NAME, CLAUDE_TMUX_CHAT_NUMBER, CLAUDE_TMUX_MODEL, CLAUDE_TMUX_WORK_DIRECTORY, CLAUDE_TMUX_SWAP_PERCENT } = environment;
    mkdirSync(dirname(savedValuesPath), { recursive: true });
    writeFileSync(savedValuesPath, JSON.stringify({ CLAUDE_TMUX_NAME, CLAUDE_TMUX_CHAT_NUMBER, CLAUDE_TMUX_MODEL, CLAUDE_TMUX_WORK_DIRECTORY, CLAUDE_TMUX_SWAP_PERCENT }, null, 2));
}

export function validateSwapPercentText(swapPercentText: string | undefined): void {
    if (swapPercentText === undefined)
        return;
    const isWholeNumberFrom1To100 = /^(100|[1-9][0-9]?)$/.test(swapPercentText);
    if (!isWholeNumberFrom1To100)
        throw new Error(`CLAUDE_TMUX_SWAP_PERCENT must be a whole number from 1 to 100, not "${swapPercentText}"`);
}

