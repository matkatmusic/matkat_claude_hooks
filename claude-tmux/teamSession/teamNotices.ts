import type { Team, TeamChat } from "./teamFile.ts";

export function listNoticeChats(team: Team, newChatName: string): TeamChat[] {
    const noticeChats: TeamChat[] = [];
    for (const chat of team.chats) {
        if (chat.status === "active") {
            if (chat.chatName !== newChatName) {
                if (chat.needsRoleText !== true)
                    noticeChats.push(chat);
            }
        }
    }
    return noticeChats;
}

function listTeamLeaderChats(chats: TeamChat[]): TeamChat[] {
    const teamLeaderChats: TeamChat[] = [];
    for (const chat of chats) {
        if (chat.isTeamLeader === true)
            teamLeaderChats.push(chat);
    }
    return teamLeaderChats;
}

function listChatsWithJob(chats: TeamChat[], job: string): TeamChat[] {
    const chatsWithJob: TeamChat[] = [];
    for (const chat of chats) {
        if (chat.job === job)
            chatsWithJob.push(chat);
    }
    return chatsWithJob;
}

function listDirectorChatsThatDoNotLead(chats: TeamChat[], directorJob: string): TeamChat[] {
    const directorChats: TeamChat[] = [];
    for (const chat of listChatsWithJob(chats, directorJob)) {
        if (chat.isTeamLeader !== true)
            directorChats.push(chat);
    }
    return directorChats;
}

function listReadFindAndTeamLeaderChats(chats: TeamChat[], readFindJob: string): TeamChat[] {
    const replacedNoticeChats: TeamChat[] = [];
    for (const chat of chats) {
        if (chat.job === readFindJob)
            replacedNoticeChats.push(chat);
        if (chat.isTeamLeader === true)
            replacedNoticeChats.push(chat);
    }
    return replacedNoticeChats;
}

function listLiveChildTeamLeaders(childTeams: Team[], liveSessionNames: string[], newChatName: string): TeamChat[] {
    const childTeamLeaderChats: TeamChat[] = [];
    for (const childTeam of childTeams) {
        const childSessionIsLive = liveSessionNames.includes(childTeam.teamName);
        if (childSessionIsLive)
            childTeamLeaderChats.push(...listTeamLeaderChats(listNoticeChats(childTeam, newChatName)));
    }
    return childTeamLeaderChats;
}

function listNoticeChatsWhenTeamLeaderReplaced(ownTeamNoticeChats: TeamChat[], oldChat: TeamChat, newChatName: string, parentTeam: Team | undefined, childTeams: Team[], liveSessionNames: string[], directorJob: string): TeamChat[] {
    const replacedNoticeChats = [...ownTeamNoticeChats];
    if (parentTeam !== undefined)
        replacedNoticeChats.push(...listChatsWithJob(listNoticeChats(parentTeam, newChatName), directorJob));
    if (oldChat.job === directorJob)
        replacedNoticeChats.push(...listLiveChildTeamLeaders(childTeams, liveSessionNames, newChatName));
    return replacedNoticeChats;
}

function listNoticeChatsWhenDirectorReplaced(ownTeamNoticeChats: TeamChat[], newChatName: string, childTeams: Team[], liveSessionNames: string[], readFindJob: string): TeamChat[] {
    const replacedNoticeChats = listReadFindAndTeamLeaderChats(ownTeamNoticeChats, readFindJob);
    replacedNoticeChats.push(...listLiveChildTeamLeaders(childTeams, liveSessionNames, newChatName));
    return replacedNoticeChats;
}

function listNoticeChatsWhenHelperReplaced(ownTeamNoticeChats: TeamChat[], oldChat: TeamChat, directorJob: string, readFindJob: string): TeamChat[] {
    const replacedNoticeChats = listTeamLeaderChats(ownTeamNoticeChats);
    if (oldChat.job === readFindJob)
        replacedNoticeChats.push(...listDirectorChatsThatDoNotLead(ownTeamNoticeChats, directorJob));
    return replacedNoticeChats;
}

export function listReplacedNoticeChats(team: Team, oldChat: TeamChat, newChatName: string, parentTeam: Team | undefined, childTeams: Team[], liveSessionNames: string[], directorJob: string, readFindJob: string): TeamChat[] {
    const ownTeamNoticeChats = listNoticeChats(team, newChatName);
    if (oldChat.isTeamLeader === true)
        return listNoticeChatsWhenTeamLeaderReplaced(ownTeamNoticeChats, oldChat, newChatName, parentTeam, childTeams, liveSessionNames, directorJob);
    if (oldChat.job === directorJob)
        return listNoticeChatsWhenDirectorReplaced(ownTeamNoticeChats, newChatName, childTeams, liveSessionNames, readFindJob);
    return listNoticeChatsWhenHelperReplaced(ownTeamNoticeChats, oldChat, directorJob, readFindJob);
}
