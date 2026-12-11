// test-helpers
import type { Team } from "./teamFile.ts";
import { listNoticeChats } from "./teamNotices.ts";

function buildNoticeTeam(): Team {
    return {
        teamName: "T",
        workDirectory: "/w",
        chats: [
            { job: "Director", chatNumber: 1, chatName: "T Director 1", pane: "%1", model: "sonnet", status: "leaving" as const },
            { job: "Director", chatNumber: 2, chatName: "T Director 2", pane: "%2", model: "sonnet", status: "active" as const },
            { job: "Planner", chatNumber: 1, chatName: "T Planner 1", pane: "%3", model: "sonnet", status: "active" as const, needsRoleText: false },
            { job: "PlanAuditor", chatNumber: 1, chatName: "T PlanAuditor 1", pane: "%4", model: "sonnet", status: "active" as const, needsRoleText: true },
        ],
    };
}

export function listNoticeChatNames(): string[] {
    const chatNames: string[] = [];
    for (const chat of listNoticeChats(buildNoticeTeam(), "T Director 2"))
        chatNames.push(chat.chatName);
    return chatNames;
}
