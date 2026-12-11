// test-helpers
import { buildReplacedChat, buildReplacedTeam, listReplacedNoticeChatNames } from "./teamTestHelpers.ts";

export function listChatNamesWhenDirectorReplaced(liveSessionNames: string[]): string[] {
    const oldChat = buildReplacedChat("T", "Director", 1, { status: "leaving" });
    const team = buildReplacedTeam("T", [
        oldChat,
        buildReplacedChat("T", "Director", 2),
        buildReplacedChat("T", "TeamLeader", 1, { isTeamLeader: true }),
        buildReplacedChat("T", "Read-Find-orchestrator", 1),
        buildReplacedChat("T", "Planner", 1),
    ]);
    const childTeam = buildReplacedTeam("C", [
        buildReplacedChat("C", "TeamLeader", 1, { isTeamLeader: true }),
        buildReplacedChat("C", "Planner", 1),
    ]);
    return listReplacedNoticeChatNames(team, oldChat, "T Director 2", undefined, [childTeam], liveSessionNames);
}
