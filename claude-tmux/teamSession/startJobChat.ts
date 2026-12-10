import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildChatName, buildDirectorPaneCommand } from "./teamCommand.ts";
import { findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { buildJobValueKey, buildPaneEnvironmentFlags } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { fillTemplate } from "../shared/chatSwap.ts";

export interface SendContext {
    values: Record<string, string>;
    teamName: string;
    allJobs: string[];
    teamFilePath: string;
    job: string;
}

export function fillSendInstructions(context: SendContext, chatName: string): string {
    return fillTemplate(context.values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_SEND_INSTRUCTIONS"], {
        chatName,
        teamName: context.teamName,
        job: context.job,
        jobs: context.allJobs.join(","),
        sendScript: `${import.meta.dirname}/sendToJob.ts`,
    });
}

function addStartingChatToTeam(context: SendContext, team: Team): TeamChat {
    const newChat: TeamChat = {
        job: context.job,
        chatNumber: 1,
        chatName: buildChatName(context.teamName, context.job, 1),
        pane: "",
        model: context.values[buildJobValueKey(context.job, "MODEL")],
        status: "starting",
    };
    team.chats.push(newChat);
    writeTeamFile(context.teamFilePath, team);
    removeTeamFileLock(context.teamFilePath);
    return newChat;
}

function splitPaneForNewChat(context: SendContext, team: Team, newChat: TeamChat): string {
    const directorPane = findChatWithStatus(team, context.values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"], "active")!.pane;
    const environmentFlags = buildPaneEnvironmentFlags(context.teamName, context.job, newChat.chatName);
    const roleText = `${context.values[buildJobValueKey(context.job, "PROMPT")]}\n${fillSendInstructions(context, newChat.chatName)}`;
    const splitCommand = ["tmux", "split-window", "-t", directorPane, "-c", team.workDirectory, "-P", "-F", "#{pane_id}", ...environmentFlags, buildDirectorPaneCommand(newChat.chatName, newChat.model, roleText)];
    const splitResult = tmux_lib.run(splitCommand, { capture_output: true, text: true, check: true });
    const newPane = splitResult.stdout.trim();
    tmux_lib.tmux_selectLayout(newPane, "tiled");
    return newPane;
}

function setPaneOfStartingChat(context: SendContext, newPane: string): void {
    createTeamFileLock(context.teamFilePath);
    const teamWithPane = readTeamFile(context.teamFilePath);
    findChatWithStatus(teamWithPane, context.job, "starting")!.pane = newPane;
    writeTeamFile(context.teamFilePath, teamWithPane);
    removeTeamFileLock(context.teamFilePath);
}

function markStartingChatActive(context: SendContext): void {
    createTeamFileLock(context.teamFilePath);
    const teamToActivate = readTeamFile(context.teamFilePath);
    findChatWithStatus(teamToActivate, context.job, "starting")!.status = "active";
    writeTeamFile(context.teamFilePath, teamToActivate);
    removeTeamFileLock(context.teamFilePath);
}

function launchChatForJob(context: SendContext, team: Team): TeamChat {
    const newChat = addStartingChatToTeam(context, team);
    const newPane = splitPaneForNewChat(context, team, newChat);
    setPaneOfStartingChat(context, newPane);
    const readinessCode = tmux_lib.tmux_waitForClaudeReadiness(newPane);
    if (readinessCode !== 0)
        throw new Error(`${newChat.chatName} did not become ready in pane ${newPane}`);
    markStartingChatActive(context);
    return { ...newChat, pane: newPane, status: "active" };
}

function findOrStartActiveChat(context: SendContext): TeamChat | undefined {
    createTeamFileLock(context.teamFilePath);
    const team = readTeamFile(context.teamFilePath);
    const activeChat = findChatWithStatus(team, context.job, "active");
    if (activeChat !== undefined) {
        removeTeamFileLock(context.teamFilePath);
        return activeChat;
    }
    const startingChat = findChatWithStatus(team, context.job, "starting");
    if (startingChat === undefined)
        return launchChatForJob(context, team);
    removeTeamFileLock(context.teamFilePath);
    tmux_lib.sleep(1);
    return undefined;
}

export function waitForActiveChatOrStartOne(context: SendContext): TeamChat {
    const startWaitSeconds = Number(context.values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_START_WAIT_SECONDS"]);
    const startedAt = Date.now();
    let targetChat: TeamChat | undefined = undefined;
    while (targetChat === undefined) {
        const waitedMilliseconds = Date.now() - startedAt;
        const hasWaitedTooLong = waitedMilliseconds > startWaitSeconds * 1000;
        if (hasWaitedTooLong)
            throw new Error(`the chat for job ${context.job} did not become active`);
        targetChat = findOrStartActiveChat(context);
    }
    return targetChat;
}
