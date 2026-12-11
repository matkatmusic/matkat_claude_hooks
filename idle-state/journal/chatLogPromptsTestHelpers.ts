// test-helpers
import { strict as assert } from "node:assert";
import { getFirstItemTime } from "./journalTestHelpers.ts";

export function createPluginPromptLine(timestamp: string, content: string, asUser?: boolean): object {
    return { type: "user", timestamp, origin: { kind: "plugin", name: "x", asUser }, message: { role: "user", content } };
}

export function assertLineIsNotMatched(line: object, promptStart: string): void {
    function getTimeOfTheLine(): string {
        return getFirstItemTime([line], promptStart);
    }
    assert.throws(getTimeOfTheLine, /no prompt in the chat log/);
}
