// test-helpers
import { getDispatcherDirectory } from "../../shared/settings.ts";

export function getMainRuleText(): string {
    return "supervisor of {baseName}";
}

export function getHelperRuleText(): string {
    return "helper of {baseName}";
}

export function getSavedChatValuesFile(sessionId: string): string {
    return `${getDispatcherDirectory()}/claude-tmux-chats/${sessionId}.json`;
}
