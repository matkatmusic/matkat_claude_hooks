// test-helpers
export function buildUserPrompt(timestamp: string): string {
    return JSON.stringify({ type: "user", timestamp, message: { content: "do it" } });
}

export function buildToolUse(name: string, filePath: string, timestamp = "2026-01-01T00:00:00Z"): string {
    const block = { type: "tool_use", name, input: { file_path: filePath } };
    return JSON.stringify({ type: "assistant", timestamp, message: { content: [block] } });
}
