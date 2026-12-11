// test-helpers
export function getMinWordLength(): number {
    return 5;
}

export function getMinSharedWords(): number {
    return 2;
}

export function createAssistantLine(text: string): string {
    return JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text }] } });
}
