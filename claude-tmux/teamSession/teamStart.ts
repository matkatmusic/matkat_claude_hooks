import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { launchChatInNewWindow } from "../shared/chatSwap.ts";
import { buildChatName, buildDirectorPaneCommand } from "./teamCommand.ts";
import { createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { buildJobValueKey, buildPaneEnvironmentFlags } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";

// Fixed window groups replace the free-slot rule.

export function listHelperWindowJobs(values: Record<string, string>): string[][] {
    const helperWindowJobs: string[][] = [];
    for (const windowLine of values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HELPER_WINDOWS"].split("\n"))
        helperWindowJobs.push(windowLine.split(","));
    return helperWindowJobs;
}


export function launchChatInSameWindow(anchorPane: string, workDirectory: string, environmentFlags: string[], paneCommand: string, values: Record<string, string>): string {
    const splitCommand = ["tmux", "split-window", "-d", "-h", "-t", anchorPane, "-c", workDirectory, "-P", "-F", "#{pane_id}", ...environmentFlags, paneCommand];
    const splitResult = tmux_lib.run(splitCommand, { capture_output: true, text: true, check: true });
    const newPane = splitResult.stdout.trim();
    tmux_lib.tmux_selectLayout(newPane, values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_WINDOW_LAYOUT"]);
    return newPane;
}

function containsHelperChat(team: Team, jobs: string[]): boolean {
    for (const chat of team.chats) {
        const chatIsHelper = jobs.includes(chat.job);
        if (chatIsHelper)
            return true;
    }
    return false;
}

function buildStartingHelperChats(teamName: string, jobs: string[], values: Record<string, string>): TeamChat[] {
    const helperChats: TeamChat[] = [];
    for (const job of jobs) {
        helperChats.push({ job, chatNumber: 1, chatName: buildChatName(teamName, job, 1), pane: "", model: values[buildJobValueKey(job, "MODEL")], status: "starting", needsRoleText: true });
    }
    return helperChats;
}

function addStartingHelperChatsToTeamFile(teamFilePath: string, jobs: string[], values: Record<string, string>): { team: Team; helperChats: TeamChat[] } {
    createTeamFileLock(teamFilePath);
    const team = readTeamFile(teamFilePath);
    const helperChatExists = containsHelperChat(team, jobs);
    if (helperChatExists) {
        removeTeamFileLock(teamFilePath);
        throw new Error("the helper chats already exist");
    }
    const helperChats = buildStartingHelperChats(team.teamName, jobs, values);
    team.chats.push(...helperChats);
    writeTeamFile(teamFilePath, team);
    removeTeamFileLock(teamFilePath);
    return { team, helperChats };
}

function findHelperChatOfJob(helperChats: TeamChat[], job: string): TeamChat {
    for (const chat of helperChats) {
        if (chat.job === job)
            return chat;
    }
    throw new Error(`the window value names the job ${job}, and the team has no such job`);
}

function storeHelperChatPane(teamFilePath: string, chatName: string, pane: string): void {
    createTeamFileLock(teamFilePath);
    const teamWithPane = readTeamFile(teamFilePath);
    for (const chat of teamWithPane.chats) {
        if (chat.chatName === chatName)
            chat.pane = pane;
    }
    writeTeamFile(teamFilePath, teamWithPane);
    removeTeamFileLock(teamFilePath);
}

function markHelperChatActive(teamFilePath: string, chatName: string): void {
    createTeamFileLock(teamFilePath);
    const teamToActivate = readTeamFile(teamFilePath);
    for (const chat of teamToActivate.chats) {
        if (chat.chatName === chatName)
            chat.status = "active";
    }
    writeTeamFile(teamFilePath, teamToActivate);
    removeTeamFileLock(teamFilePath);
}

function createHelperChatPane(team: Team, helperChat: TeamChat, anchorPane: string, startsNewWindow: boolean, values: Record<string, string>): string {
    const environmentFlags = buildPaneEnvironmentFlags(team.teamName, helperChat.job, helperChat.chatName);
    const paneCommand = buildDirectorPaneCommand(helperChat.chatName, helperChat.model, "");
    if (startsNewWindow)
        return launchChatInNewWindow(anchorPane, team.workDirectory, environmentFlags, paneCommand);
    return launchChatInSameWindow(anchorPane, team.workDirectory, environmentFlags, paneCommand, values);
}

function launchWindowOfHelperChats(teamFilePath: string, team: Team, helperChats: TeamChat[], windowJobs: string[], previousWindowPane: string, values: Record<string, string>): string {
    let lastPaneInWindow = previousWindowPane;
    let firstPaneInWindow = "";
    for (const job of windowJobs) {
        const helperChat = findHelperChatOfJob(helperChats, job);
        const startsNewWindow = firstPaneInWindow === "";
        helperChat.pane = createHelperChatPane(team, helperChat, lastPaneInWindow, startsNewWindow, values);
        storeHelperChatPane(teamFilePath, helperChat.chatName, helperChat.pane);
        if (startsNewWindow)
            firstPaneInWindow = helperChat.pane;
        lastPaneInWindow = helperChat.pane;
    }
    return firstPaneInWindow;
}

function waitForHelperChatsAndMarkActive(teamFilePath: string, helperChats: TeamChat[]): void {
    for (const helperChat of helperChats) {
        console.log(`Starting ${helperChat.chatName}. Waiting for the chat to be ready.`);
        const readinessCode = tmux_lib.tmux_waitForClaudeReadiness(helperChat.pane);
        if (readinessCode !== 0)
            throw new Error(`${helperChat.chatName} did not become ready in pane ${helperChat.pane}`);
        markHelperChatActive(teamFilePath, helperChat.chatName);
    }
}

function listHelperChatNames(helperChats: TeamChat[]): string[] {
    const helperChatNames: string[] = [];
    for (const helperChat of helperChats)
        helperChatNames.push(helperChat.chatName);
    return helperChatNames;
}

export function launchHelperChats(teamFilePath: string, directorPane: string, values: Record<string, string>): string[] {
    const jobs = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"].split(",");
    const { team, helperChats } = addStartingHelperChatsToTeamFile(teamFilePath, jobs, values);
    let previousWindowPane = directorPane;
    for (const windowJobs of listHelperWindowJobs(values))
        previousWindowPane = launchWindowOfHelperChats(teamFilePath, team, helperChats, windowJobs, previousWindowPane, values);
    waitForHelperChatsAndMarkActive(teamFilePath, helperChats);
    return listHelperChatNames(helperChats);
}
