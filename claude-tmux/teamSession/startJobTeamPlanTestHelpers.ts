// test-helpers
import type { Team } from "./teamFile.ts";

export function getTeam(): Team {
    return { teamName: "t", workDirectory: "/w", chats: [{ job: "Director", chatNumber: 1, chatName: "t Director 1", pane: "%1", model: "sonnet", status: "active" }] };
}
