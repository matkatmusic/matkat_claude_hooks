import { getDispatcherDirectory, getValues, readSettings } from "../../shared/settings.ts";
import { buildTeamFilePath, findChatWithStatus, createTeamFileLock, readTeamFile, removeTeamFileLock, writeTeamFile } from "./teamFile.ts";
import { buildJobValueKey, buildMessageWithRoleText, parseSendTarget } from "./teamText.ts";
import type { TeamChat } from "./teamFile.ts";
import { fillTemplate } from "../shared/chatSwap.ts";
import { sendTextToChat } from "../shared/chatSend.ts";
import { fillSendInstructions, waitForActiveChatOrStartOne } from "./startJobChat.ts";
import type { SendContext } from "./startJobChat.ts";

interface Sender {
    teamName: string;
    senderJob: string;
    senderChatName: string;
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

function findOldChat(context: SendContext): TeamChat {
    createTeamFileLock(context.teamFilePath);
    const teamWithOldChat = readTeamFile(context.teamFilePath);
    removeTeamFileLock(context.teamFilePath);
    const oldChat = findChatWithStatus(teamWithOldChat, context.job, "leaving");
    if (oldChat === undefined)
        throw new Error(`job ${context.job} has no old chat`);
    return oldChat;
}

function markRoleTextSent(context: SendContext, targetChat: TeamChat): void {
    createTeamFileLock(context.teamFilePath);
    const teamWithRoleTextSent = readTeamFile(context.teamFilePath);
    for (const chat of teamWithRoleTextSent.chats) {
        if (chat.chatName === targetChat.chatName)
            chat.needsRoleText = false;
    }
    writeTeamFile(context.teamFilePath, teamWithRoleTextSent);
    removeTeamFileLock(context.teamFilePath);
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
    const values = getValues(readSettings(getDispatcherDirectory()), "claude-tmux-team");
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
