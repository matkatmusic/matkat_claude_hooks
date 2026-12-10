// @ts-ignore bun:test has no types in this tsconfig
import { expect, test } from "bun:test";
import { addUsageToTokenTotals } from "./replayCheckerPass";

function assertUsageAddsToTokenTotals(): void {
    const context = { dir: "", hasNewPromptOverride: false, logFilePath: "", tokenTotals: { input: 1, output: 1, cacheWrite: 1, cacheRead: 1 }, prompts: {} };
    addUsageToTokenTotals(context, { input_tokens: 2, output_tokens: 3, cache_creation_input_tokens: 4, cache_read_input_tokens: 5 });
    expect(context.tokenTotals).toEqual({ input: 3, output: 4, cacheWrite: 5, cacheRead: 6 });
}
test("the usage of one call adds to the token totals", assertUsageAddsToTokenTotals);
