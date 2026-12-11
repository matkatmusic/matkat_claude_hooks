// test-helpers
import type { Team, TeamChat } from "./teamFile.ts";
import { listReplacedNoticeChats } from "./teamNotices.ts";

export function buildSampleTeam() {
    return {
        teamName: "feature X",
        workDirectory: "/w",
        chats: [{ job: "planner", chatNumber: 1, chatName: "feature X planner 1", pane: "%1", model: "sonnet", status: "active" as const }],
    };
}

export function buildTeamInMiddleOfSwap() {
    return {
        teamName: "feature X",
        workDirectory: "/w",
        chats: [
            { job: "planner", chatNumber: 1, chatName: "feature X planner 1", pane: "%1", model: "sonnet", status: "leaving" as const },
            { job: "planner", chatNumber: 2, chatName: "feature X planner 2", pane: "%2", model: "sonnet", status: "starting" as const },
        ],
    };
}

export function buildReplacedChat(teamName: string, job: string, chatNumber: number, extraFields: Partial<TeamChat> = {}): TeamChat {
    return { job, chatNumber, chatName: `${teamName} ${job} ${chatNumber}`, pane: "%1", model: "sonnet", status: "active" as const, needsRoleText: false, ...extraFields };
}

export function buildReplacedTeam(teamName: string, chats: TeamChat[]): Team {
    return { teamName, workDirectory: "/w", chats };
}

export function listReplacedNoticeChatNames(team: Team, oldChat: TeamChat, newChatName: string, parentTeam: Team | undefined, childTeams: Team[], liveSessionNames: string[]): string[] {
    const chatNames: string[] = [];
    for (const chat of listReplacedNoticeChats(team, oldChat, newChatName, parentTeam, childTeams, liveSessionNames, "Director", "Read-Find-orchestrator"))
        chatNames.push(chat.chatName);
    return chatNames.sort();
}

export function buildLeaderTeam(): Team {
    return {
        teamName: "T",
        workDirectory: "/w",
        chats: [
            { job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%1", model: "fable", status: "active" as const, isTeamLeader: true },
            { job: "Planner", chatNumber: 1, chatName: "T Planner 1", pane: "%2", model: "sonnet", status: "leaving" as const },
            { job: "Planner", chatNumber: 2, chatName: "T Planner 2", pane: "%3", model: "sonnet", status: "active" as const },
        ],
    };
}
