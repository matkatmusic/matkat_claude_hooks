// test-helpers
import { createCheck, createLap } from "./loopWorkflowTestHelper.ts";

export function createSplitAnswers(): Record<string, unknown[]> {
    const firstLap = createLap("split", { splitFiles: ["/a.ts"], maxFileLines: 150, leftForYouCount: 2 });
    const lastLap = createLap("done", { leftForYouCount: 3, filesWithDebtCount: 4, debtLogPath: "/logs/repo.json" });
    return { "program:startLap": [firstLap, lastLap], "program:splitLongFiles": [{ newFiles: [], leftFiles: ["/a.ts"] }], "program:checkLap": [createCheck()],"test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
}
