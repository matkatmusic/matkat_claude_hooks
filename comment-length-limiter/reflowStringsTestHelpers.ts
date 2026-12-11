// test-helpers
import assert from "node:assert/strict";
import { applyReflowToSource } from "./reflowSource.ts";

export function getProseBlock(): string[] {
    return ["  /*", "    a note that wraps", "    over two lines", "  */"];
}

export function getWrappedRun(): string[] {
    return ["// a note that wraps", "// over two lines"];
}

export function getJoinedRun(): string {
    return "// a note that wraps over two lines";
}

export function assertSourceKeepsExactText(lines: string[]): void {
    // join the source one time
    const source = lines.join("\n");
    const result = applyReflowToSource(source, "a.ts");
    // the text is the same and nothing is reported
    assert.deepEqual(result, { text: source, runs: [] });
}

export function assertCommentAfterCodeIsJoined(code: string): void {
    // join a source whose last two lines are a wrapped comment
    const { text } = applyReflowToSource([code, ...getWrappedRun()].join("\n"), "a.ts");
    // only the comment changes
    assert.equal(text, `${code}\n${getJoinedRun()}`);
}
