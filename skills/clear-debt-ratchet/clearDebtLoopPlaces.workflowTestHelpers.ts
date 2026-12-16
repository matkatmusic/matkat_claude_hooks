// test-helpers
// Runs one lap with a rename box, with fake agents.
import type { LoopRun } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createSketchLap, executeFixLap } from "./sketchLoop.workflowTestHelpers.ts";

export function executeFileRenameLap(repairAnswer: unknown, extraFields: Record<string, unknown> = {}): Promise<LoopRun> {
    const renamed = { nameGroups: [], leftoverLines: ["leftover: a.txt:1: one", "leftover: a.txt:2: two"], ...extraFields };
    const lap = createSketchLap(SketchBlock.B_RENAME_FILES, { fileNameRename: true });
    return executeFixLap(lap, { "program:renameDebtFiles": [renamed], "rename-leftovers": [repairAnswer] });
}

export function executeFunctionRenameLap(leftLines: string[]): Promise<LoopRun> {
    const lap = createSketchLap(SketchBlock.B_RENAME_FUNCTIONS, { renames: [{ path: "/repo/a.ts", functionName: "thing" }] });
    // return executeFixLap(lap, { "name:thing": [{ newName: "getThing" }], "rename-run": [{ failedRenames: [], leftLines }] });
    // return executeFixLap(lap, { "name-picks": [{ picks: [{ path: "/repo/a.ts", functionName: "thing", newName: "getThing" }] }], "rename-run": [{ failedRenames: [], leftLines }] });
    return executeFixLap(lap, { "names:/repo/a.ts": [{ names: [{ path: "/repo/a.ts", functionName: "thing", newName: "getThing" }] }], "rename-run": [{ failedRenames: [], leftLines }] });
}
