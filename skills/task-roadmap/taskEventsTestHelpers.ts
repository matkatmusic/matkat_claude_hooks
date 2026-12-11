// test-helpers
export function buildTitleLine(sessionId: string, customTitle: string): string {
    return JSON.stringify({ type: "custom-title", customTitle, sessionId });
}
