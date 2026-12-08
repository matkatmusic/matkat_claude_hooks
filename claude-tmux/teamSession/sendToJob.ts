import { DISPATCHER_DIR, getValues, readSettings } from "../../shared/settings.ts";
import { tmux_lib } from "../../tests/external/tmux_lib/tmuxLib.ts";
import { buildChatName, buildDirectorPaneCommand } from "./teamCommand.ts";
import { buildTeamFilePath, findChatWithStatus, lockTeamFile, readTeamFile, unlockTeamFile, writeTeamFile } from "./teamFile.ts";
import { buildJobValueKey, buildMessageWithRoleText, buildPaneEnvironmentFlags, parseSendTarget } from "./teamText.ts";
import type { Team, TeamChat } from "./teamFile.ts";
import { fillTemplate } from "../shared/chatSwap.ts";
import { sendTextToChat } from "../shared/chatSend.ts";

interface Sender {
    teamName: string;
    senderJob: string;
    senderChatName: string;
}

interface SendContext {
    values: Record<string, string>;
    teamName: string;
    allJobs: string[];
    teamFilePath: string;
    job: string;
}

function getSendArguments(): { job: string; isOldChat: boolean; text: string } {
    const scriptArguments = process.argv.slice(2);
    if (scriptArguments.length !== 2)
        throw new Error('usage: sendToJob.ts <job> "<text>"');
    const [target, text] = scriptArguments;
    const { job, isOldChat } = parseSendTarget(target);
    return { job, isOldChat, text };
}

function getSenderFromEnvironment(): Sender {
    const teamName = process.env.CLAUDE_TMUX_TEAM_NAME;
    const senderJob = process.env.CLAUDE_TMUX_TEAM_JOB;
    const senderChatName = process.env.CLAUDE_TMUX_TEAM_CHAT_NAME;
    const hasNoTeamName = teamName === undefined;
    const hasNoSenderJob = senderJob === undefined;
    const hasNoSenderChatName = senderChatName === undefined;
    const isOutsideTeamChat = hasNoTeamName || hasNoSenderJob || hasNoSenderChatName;
    if (isOutsideTeamChat)
        throw new Error("sendToJob.ts must run inside a claude-tmux team chat");
    return { teamName, senderJob, senderChatName };
}

function getAllJobs(values: Record<string, string>, job: string): string[] {
    const directorJob = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"];
    const jobList = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"];
    const allJobs = [directorJob, ...jobList.split(",")];
    const isKnownJob = allJobs.includes(job);
    if (!isKnownJob)
        throw new Error(`unknown job ${job}. Jobs: ${allJobs.join(",")}`);
    return allJobs;
}

function fillSendInstructions(context: SendContext, chatName: string): string {
    return fillTemplate(context.values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_SEND_INSTRUCTIONS"], {
        chatName,
        teamName: context.teamName,
        job: context.job,
        jobs: context.allJobs.join(","),
        sendScript: `${import.meta.dirname}/sendToJob.ts`,
    });
}

function findOldChat(context: SendContext): TeamChat {
    lockTeamFile(context.teamFilePath);
    const teamWithOldChat = readTeamFile(context.teamFilePath);
    unlockTeamFile(context.teamFilePath);
    const oldChat = findChatWithStatus(teamWithOldChat, context.job, "leaving");
    if (oldChat === undefined)
        throw new Error(`job ${context.job} has no old chat`);
    return oldChat;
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
    unlockTeamFile(context.teamFilePath);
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
    lockTeamFile(context.teamFilePath);
    const teamWithPane = readTeamFile(context.teamFilePath);
    findChatWithStatus(teamWithPane, context.job, "starting")!.pane = newPane;
    writeTeamFile(context.teamFilePath, teamWithPane);
    unlockTeamFile(context.teamFilePath);
}

function activateStartingChat(context: SendContext): void {
    lockTeamFile(context.teamFilePath);
    const teamToActivate = readTeamFile(context.teamFilePath);
    findChatWithStatus(teamToActivate, context.job, "starting")!.status = "active";
    writeTeamFile(context.teamFilePath, teamToActivate);
    unlockTeamFile(context.teamFilePath);
}

function startChatForJob(context: SendContext, team: Team): TeamChat {
    const newChat = addStartingChatToTeam(context, team);
    const newPane = splitPaneForNewChat(context, team, newChat);
    setPaneOfStartingChat(context, newPane);
    const readinessCode = tmux_lib.tmux_waitForClaudeReadiness(newPane);
    if (readinessCode !== 0)
        throw new Error(`${newChat.chatName} did not become ready in pane ${newPane}`);
    activateStartingChat(context);
    return { ...newChat, pane: newPane, status: "active" };
}

function findOrStartActiveChat(context: SendContext): TeamChat | undefined {
    lockTeamFile(context.teamFilePath);
    const team = readTeamFile(context.teamFilePath);
    const activeChat = findChatWithStatus(team, context.job, "active");
    if (activeChat !== undefined) {
        unlockTeamFile(context.teamFilePath);
        return activeChat;
    }
    const startingChat = findChatWithStatus(team, context.job, "starting");
    if (startingChat === undefined)
        return startChatForJob(context, team);
    unlockTeamFile(context.teamFilePath);
    tmux_lib.sleep(1);
    return undefined;
}

function waitForActiveChatOrStartOne(context: SendContext): TeamChat {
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

function markRoleTextSent(context: SendContext, targetChat: TeamChat): void {
    lockTeamFile(context.teamFilePath);
    const teamWithRoleTextSent = readTeamFile(context.teamFilePath);
    for (const chat of teamWithRoleTextSent.chats) {
        if (chat.chatName === targetChat.chatName)
            chat.needsRoleText = false;
    }
    writeTeamFile(context.teamFilePath, teamWithRoleTextSent);
    unlockTeamFile(context.teamFilePath);
}

function sendMessageToChat(context: SendContext, targetChat: TeamChat, sender: Sender, text: string): void {
    const { senderChatName, senderJob } = sender;
    const messageHeader = fillTemplate(context.values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_MESSAGE_HEADER"], { senderChatName, senderJob });
    const roleTextForTarget = `${context.values[buildJobValueKey(context.job, "PROMPT")]}\n${fillSendInstructions(context, targetChat.chatName)}`;
    const dialogWaitSeconds = Number(context.values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIALOG_WAIT_SECONDS"]);
    sendTextToChat(targetChat.pane, targetChat.chatName, buildMessageWithRoleText(targetChat, roleTextForTarget, `${messageHeader}\n${text}`), dialogWaitSeconds);
    if (targetChat.needsRoleText === true)
        markRoleTextSent(context, targetChat);
}

function main(): void {
    const { job, isOldChat, text } = getSendArguments();
    const sender = getSenderFromEnvironment();
    const values = getValues(readSettings(DISPATCHER_DIR), "claude-tmux-team");
    const allJobs = getAllJobs(values, job);
    const teamFilePath = buildTeamFilePath(values["CLAUDE_HOOKS_SESSION_STATE_DIR"], sender.teamName);
    const context: SendContext = { values, teamName: sender.teamName, allJobs, teamFilePath, job };
    const targetChat = isOldChat ? findOldChat(context) : waitForActiveChatOrStartOne(context);
    sendMessageToChat(context, targetChat, sender, text);
    console.log(`sent to "${targetChat.chatName}"`);
}

if (import.meta.main) {
    main();
}
