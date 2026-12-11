// test-helpers
import { createTimestamp, createTypedPromptLine } from "./journalTestHelpers.ts";

export function createThreePromptLog(): object[] {
    return [
        createTypedPromptLine(createTimestamp(1, 9, 0), "add the button"),
        createTypedPromptLine(createTimestamp(1, 10, 0), "change the color"),
        createTypedPromptLine(createTimestamp(1, 11, 0), "write the notes"),
    ];
}

export function createQuotePrompt(timestamp: string): object {
    return createTypedPromptLine(timestamp, "<!-- attach -->\n> quoted text\n\nThis assumption is wrong.");
}
