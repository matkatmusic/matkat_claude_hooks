// test-helpers
// import { createCheck, createLap } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createSketchLap } from "./sketchLoop.workflowTestHelpers.ts";

// One split box, then the exit box. The split program leaves one file for an agent.
export function createSplitAnswers(): Record<string, unknown[]> {
    // const firstLap = createLap("split", { splitFiles: ["/a.ts"], maxFileLines: 150, leftForYouCount: 2 });
    // const lastLap = createLap("done", { leftForYouCount: 3, filesWithDebtCount: 4, debtLogPath: "/logs/repo.json" });
    // return { "program:startLap": [firstLap, lastLap], "program:splitLongFiles": [{ newFiles: [], leftFiles: ["/a.ts"] }], "program:checkLap": [createCheck()],"test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    const firstLap = createSketchLap(SketchBlock.B_SPLIT_FILES, { splitFiles: ["/a.ts"], maxFileLines: 150 });
    const laps = [firstLap, createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)];
    return { "program:startSketchLap": laps, "program:splitLongFiles": [{ newFiles: [], leftFiles: ["/a.ts"] }], "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)] };
}
