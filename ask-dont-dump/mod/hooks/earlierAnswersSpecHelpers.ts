// test-helpers
import type { EngineInterface } from "claude-code";

interface FakeToolUse { tool: string; result?: unknown }

export function createFakeEngine(messages: { toolUses: FakeToolUse[] }[]): EngineInterface {
    async function getMessages() {
        return messages;
    }
    return { session: { messages: getMessages } } as unknown as EngineInterface;
}
