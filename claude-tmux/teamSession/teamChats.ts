import { buildChatName } from "./teamCommand.ts";
import { findChatWithStatus } from "./teamFile.ts";
import type { Team, TeamChat } from "./teamFile.ts";

export function addReplacementChat(team: Team, job: string): { oldChat: TeamChat; newChat: TeamChat } {
    const oldChat = findChatWithStatus(team, job, "active");
    if (oldChat === undefined)
        throw new Error(`job ${job} has no active chat`);
    oldChat.status = "leaving";
    const chatNumber = oldChat.chatNumber + 1;
    const newChat: TeamChat = { job, chatNumber, chatName: buildChatName(team.teamName, job, chatNumber), pane: "", model: oldChat.model, status: "starting" };
    if (oldChat.isTeamLeader === true)
        newChat.isTeamLeader = true;
    team.chats.push(newChat);
    return { oldChat, newChat };
}

export function findTeamLeader(team: Team): TeamChat | undefined {
    for (const chat of team.chats) {
        if (chat.isTeamLeader === true) {
            if (chat.status !== "leaving")
                return chat;
        }
    }
    return undefined;
}

export function markDirectorAsTeamLeader(team: Team, directorJob: string): void {
    const existingTeamLeader = findTeamLeader(team);
    if (existingTeamLeader !== undefined)
        throw new Error("the team already has a team leader");
    const directorChat = findChatWithStatus(team, directorJob, "active");
    if (directorChat === undefined)
        throw new Error(`job ${directorJob} has no active chat`);
    directorChat.isTeamLeader = true;
}

export function countLiveJobTeams(team: Team, childTeams: Team[], liveSessionNames: string[]): number {
    let liveJobTeamCount = 0;
    const ownTeamLeader = findTeamLeader(team);
    if (ownTeamLeader !== undefined)
        liveJobTeamCount++;
    for (const childTeam of childTeams) {
        const childSessionIsLive = liveSessionNames.includes(childTeam.teamName);
        if (childSessionIsLive)
            liveJobTeamCount++;
    }
    return liveJobTeamCount;
}

export function removeReplacementChat(team: Team, job: string, oldChatName: string): TeamChat | undefined {
    const startingChat = findChatWithStatus(team, job, "starting");
    if (startingChat === undefined)
        return undefined;
    for (const chat of team.chats) {
        if (chat.chatName === oldChatName)
            chat.status = "active";
    }
    team.chats.splice(team.chats.indexOf(startingChat), 1);
    return startingChat;
}

export function removeChat(team: Team, chatName: string): void {
    for (let chatIndex = 0; chatIndex < team.chats.length; chatIndex++) {
        if (team.chats[chatIndex].chatName === chatName) {
            team.chats.splice(chatIndex, 1);
            return;
        }
    }
}

export function findDirectorChatOfJobTeam(team: Team, parentTeam: Team | undefined, teamLeaderJob: string, directorJob: string, swappedJob: string): TeamChat | undefined {
    const teamLeader = findTeamLeader(team);
    if (teamLeader === undefined)
        return undefined;
    if (teamLeader.job !== teamLeaderJob)
        return undefined;
    if (swappedJob === directorJob)
        return undefined;
    const teamWithDirector = parentTeam ?? team;
    const directorChat = findChatWithStatus(teamWithDirector, directorJob, "active");
    if (directorChat === undefined)
        throw new Error(`the Director of team ${team.teamName} has no active chat`);
    return directorChat;
}

export function listChatsInSwap(team: Team): TeamChat[] {
    const chatsInSwap: TeamChat[] = [];
    for (const chat of team.chats) {
        if (chat.status !== "active")
            chatsInSwap.push(chat);
    }
    return chatsInSwap;
}

export function findPlanAuditorToWaitFor(team: Team, planAuditorJob: string): TeamChat | undefined {
    return findChatWithStatus(team, planAuditorJob, "active");
}
