#!/usr/bin/env bun
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { writeBlockDecision } from "../../shared/sessionTasks.ts";
import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { fillTemplate } from "../shared/chatSwap.ts";
import { buildSingleChatEnvironmentFlags, buildSingleChatName, buildSingleChatPaneCommand, validateSwapPercentText } from "./singleChat.ts";
import { openTrackerOfPane, updateTrackerWithNextChatNumber } from "./singleChatTracker.ts";
// UserPromptSubmit hook: /tmux-new-helper [model] starts a helper chat in a new tmux window.

export function removeHelperSuffix(chatName: string): string {
    return chatName.replace(/ helper \d+$/, "");
}

export function getHelperBaseName(claudeTmuxName: string | undefined, sessionTitle: string | undefined): string {
    // a helper chat has CLAUDE_TMUX_NAME "<base> helper"
    if (claudeTmuxName !== undefined)
        return claudeTmuxName.replace(/ helper$/, "");
    // session_title is the chat name in the hook payload.
    if (!sessionTitle)
        throw new Error("The hook payload has no session_title.");
    return removeHelperSuffix(sessionTitle);
}

export function getHelperWorkDirectory(claudeTmuxWorkDirectory: string | undefined, currentDirectory: string): string {
    if (claudeTmuxWorkDirectory !== undefined)
        return claudeTmuxWorkDirectory;
    return currentDirectory;
}

export function getHelperModel(typedModel: string, defaultHelperModel: string): string {
    if (typedModel === "")
        return defaultHelperModel;
    return typedModel;
}

function executeTmux(args: string[]): string {
    return execFileSync("tmux", args, { encoding: "utf8" }).trim();
}

function listArgumentWords(argumentText: string): string[] {
    const words: string[] = [];
    for (const word of argumentText.split(/\s+/)) {
        if (word !== "")
            words.push(word);
    }
    return words;
}

function readLeadingHelperCount(words: string[]): number {
    if (words.length > 0) {
        const isFirstWordNumber = /^-?\d+$/.test(words[0]);
        if (isFirstWordNumber)
            return Number(words.shift());
    }
    return 1;
}

function validateNewHelperArguments(helperCount: number, modelWordCount: number): void {
    if (helperCount <= 0)
        throw new Error(`/tmux-new-helper needs a number above 0, got ${helperCount}.`);
    if (modelWordCount > 1)
        throw new Error("/tmux-new-helper takes [N] [model]: the number goes first, then one model word.");
}

export function parseNewHelperArguments(argumentText: string): { helperCount: number; model: string } {
    const words = listArgumentWords(argumentText);
    const helperCount = readLeadingHelperCount(words);
    validateNewHelperArguments(helperCount, words.length);
    let model = "";
    if (words.length === 1)
        model = words[0];
    return { helperCount, model };
}

export function buildHelperSupervisorPrompt(template: string, supervisorChatName: string, supervisorBaseName: string): string {
    const supervisorHandle = `@${supervisorChatName.split(" ").join("-")}`;
    return fillTemplate(template, { supervisorHandle, supervisorBaseName });
}

function findGitRootOfWorkDirectory(workDirectory: string): string {
    const gitRootResult = spawnSync("git", ["-C", workDirectory, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    if (gitRootResult.status !== 0)
        throw new Error("/tmux-new-helper must start inside a git repository: the handoff file goes to the .idleState folder of the project root");
    return gitRootResult.stdout.trim();
}

function createHelperWindow(tmuxPane: string, helperChatName: string, helperCounterName: string, helperNumber: number, helperModel: string, workDirectory: string): void {
    const swapPercent = process.env.CLAUDE_TMUX_SWAP_PERCENT ?? "";
    const environmentFlags = buildSingleChatEnvironmentFlags(helperCounterName, helperNumber, helperModel, workDirectory, swapPercent);
    const paneCommand = buildSingleChatPaneCommand(helperChatName, helperModel, "");
    const windowId = executeTmux(["display", "-p", "-t", tmuxPane, "#{window_id}"]);
    executeTmux(["new-window", "-d", "-a", "-t", windowId, "-n", helperChatName, "-c", workDirectory, ...environmentFlags, paneCommand]);
}

export function launchHelperChat(tmuxPane: string, payload: Record<string, string>, model: string, supervisorChatName: string): string {
    // // session_title is the chat name in the hook payload.
    const workDirectory = getHelperWorkDirectory(process.env.CLAUDE_TMUX_WORK_DIRECTORY, payload.cwd);
    const gitRoot = findGitRootOfWorkDirectory(workDirectory);
    validateSwapPercentText(process.env.CLAUDE_TMUX_SWAP_PERCENT);
    const baseName = getHelperBaseName(process.env.CLAUDE_TMUX_NAME, payload.session_title);
    const helperCounterName = `${baseName} helper`;
    const trackerPath = openTrackerOfPane(tmuxPane, gitRoot);
    const helperNumber = updateTrackerWithNextChatNumber(trackerPath, helperCounterName, 0);
    const helperChatName = buildSingleChatName(helperCounterName, helperNumber);
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux");
    const helperModel = getHelperModel(model, values["CLAUDE_HOOKS_CLAUDE_TMUX_HELPER_MODEL"]);
    createHelperWindow(tmuxPane, helperChatName, helperCounterName, helperNumber, helperModel, workDirectory);
    return helperChatName;
}

export function buildHelpersCreatedNotice(template: string, helperChatNames: string[]): string {
    const helperHandles: string[] = [];
    for (const helperChatName of helperChatNames)
        helperHandles.push(`@${helperChatName.split(" ").join("-")}`);
    return fillTemplate(template, { helperHandles: helperHandles.join(", ") });
}

function readSlashPrompt(payload: Record<string, unknown>): string {
    return (typeof payload.prompt === "string" ? payload.prompt.trimStart() : "").replace(/^\/[\w-]+:/, "/");
}

function buildReadyMessage(tmuxPane: string, payload: Record<string, string>, model: string, helperCount: number): string {
    const readyLines: string[] = [];
    for (let helperIndex = 0; helperIndex < helperCount; helperIndex++)
        readyLines.push(`${launchHelperChat(tmuxPane, payload, model, payload.session_title)} is ready.`);
    return readyLines.join("\n");
}

function main(): void {
    const payload = JSON.parse(readFileSync(0, "utf8"));
    const prompt = readSlashPrompt(payload);
    const isNewHelper = prompt === "/tmux-new-helper" || prompt.startsWith("/tmux-new-helper ");
    if (!isNewHelper)
        process.exit(0);
    const tmuxPane = process.env.TMUX_PANE;
    if (!tmuxPane) {
        writeBlockDecision("Run this inside tmux.");
        process.exit(0);
    }
    const { helperCount, model } = parseNewHelperArguments(prompt.slice("/tmux-new-helper".length).trim());
    writeBlockDecision(buildReadyMessage(tmuxPane, payload, model, helperCount));
}

if (import.meta.main) {
    main();
}
