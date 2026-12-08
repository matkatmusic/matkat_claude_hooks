import { fillTemplate } from "../shared/chatSwap.ts";
import { findTeamLeader } from "./teamChats.ts";
import { buildChatName } from "./teamCommand.ts";
import { findChatWithStatus } from "./teamFile.ts";
import type { Team, TeamChat } from "./teamFile.ts";

export function buildJobChatFields(team: Team, jobs: string[]): Record<string, string> {
    const fields: Record<string, string> = {};
    for (const job of jobs) {
        let chat = findChatWithStatus(team, job, "active");
        if (chat === undefined)
            chat = findChatWithStatus(team, job, "starting");
        const jobWithLettersAndDigits = job.replace(/[^a-zA-Z0-9]/g, "");
        const fieldKey = `${jobWithLettersAndDigits[0].toLowerCase()}${jobWithLettersAndDigits.slice(1)}Chat`;
        if (chat === undefined)
            fields[fieldKey] = buildChatName(team.teamName, job, 1);
        else
            fields[fieldKey] = chat.chatName;
    }
    return fields;
}

export function buildMessageWithRoleText(chat: TeamChat, roleText: string, message: string): string {
    if (chat.needsRoleText === true)
        return `${roleText}\n\n${message}`;
    return message;
}

export function buildHandle(chatName: string): string {
    return `@"${chatName}"`;
}

function findCurrentChatName(team: Team, job: string): string {
    let chat = findChatWithStatus(team, job, "active");
    if (chat === undefined)
        chat = findChatWithStatus(team, job, "starting");
    if (chat === undefined)
        return buildChatName(team.teamName, job, 1);
    return chat.chatName;
}

export function buildHandleList(team: Team, values: Record<string, string>, directorChat?: TeamChat): string {
    const teamLeader = findTeamLeader(team);
    if (teamLeader === undefined)
        throw new Error("the team has no team leader");
    const lineTemplate = values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_HANDLE_LINE"];
    const lines = [fillTemplate(lineTemplate, { chatName: teamLeader.chatName, role: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_TEAMLEADER_JOB"] })];
    for (const job of values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_JOBS"].split(",")) {
        const chatName = findCurrentChatName(team, job);
        lines.push(fillTemplate(lineTemplate, { chatName, role: job }));
    }
    if (directorChat !== undefined)
        lines.push(fillTemplate(lineTemplate, { chatName: directorChat.chatName, role: values["CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_DIRECTOR_JOB"] }));
    return lines.join("\n");
}

export function parseSendTarget(target: string): { job: string; isOldChat: boolean } {
    const targetIsOldChat = target.startsWith("old-");
    if (targetIsOldChat)
        return { job: target.slice("old-".length), isOldChat: true };
    return { job: target, isOldChat: false };
}

export function buildJobValueKey(job: string, suffix: "MODEL" | "PROMPT"): string {
    return `CLAUDE_HOOKS_CLAUDE_TMUX_TEAM_${job.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_${suffix}`;
}

export function buildPaneEnvironmentFlags(teamName: string, job: string, chatName: string): string[] {
    return ["-e", `CLAUDE_TMUX_TEAM_NAME=${teamName}`, "-e", `CLAUDE_TMUX_TEAM_JOB=${job}`, "-e", `CLAUDE_TMUX_TEAM_CHAT_NAME=${chatName}`];
}

export function getReplacementChatModel(oldChat: TeamChat, teamLeaderJob: string, values: Record<string, string>): string {
    if (oldChat.job === teamLeaderJob)
        return values[buildJobValueKey(teamLeaderJob, "MODEL")];
    return oldChat.model;
}
