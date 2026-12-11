// test-helpers
export function getScratchRoot(): string {
    return "/private/tmp";
}

export async function loadTranscriptTokens() {
    return await import("./transcriptTokens.ts");
}

export function buildSidecarTranscriptText(): string {
    const lines = [
        buildGoodLine("msg_b", 100, 40),
        buildGoodLine("msg_a", 10, 2), // already counted in the parent
    ];
    return lines.join("\n");
}

export function buildGoodLine(id: string, inputTokens: number, outputTokens: number): string {
    return JSON.stringify({ message: { id, usage: { input_tokens: inputTokens, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: outputTokens } } });
}
