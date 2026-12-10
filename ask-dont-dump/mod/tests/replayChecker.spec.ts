// @ts-ignore bun:test has no types in this tsconfig
import { expect, test } from "bun:test";
import { buildSummaryRows } from "./replayChecker";

function assertSummaryRowCountsOnlyPassedRuns(): void {
    const plan = { versionsToRun: ["OLD"], samplesToRun: [{ id: "a", expect: true, text: "" }], runsPerSample: 2, isSingleRun: false };
    const passed = { version: "OLD", id: "a", expect: true, run: 1, ok: true, reason: "", raw: "" };
    const failed = { ...passed, run: 2, ok: false };
    expect(buildSummaryRows(plan, [passed, failed])).toEqual(["a | true | OLD 1/2 | NEW 0/2"]);
}
test("a summary row counts only the passed runs", assertSummaryRowCountsOnlyPassedRuns);
