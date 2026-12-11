// test-helpers
import type { SwapRequest } from "./swapChatSteps.ts";

export function buildDirectoryRequest(job: string, worktreePath: string | undefined): SwapRequest {
    return { job, directorJob: "Director", team: { teamName: "feature X", workDirectory: "/work", worktreePath, chats: [] } } as unknown as SwapRequest;
}
