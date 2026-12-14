// test-helpers
// import { createCheck, createLap } from "./loopWorkflowTestHelper.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { createCodeChange, createSketchLap } from "./sketchLoop.workflowTestHelpers.ts";

interface FileNameGroup {
    newPaths: string[];
    listedPaths: string[];
}

export function createGroup(firstPath: string, secondPath: string): FileNameGroup {
    return { newPaths: ["/repo/shared.ts"], listedPaths: [firstPath, secondPath] };
}

function createPicks(group: FileNameGroup): Record<string, unknown> {
    return { picks: [{ path: group.listedPaths[0], newStem: "firstName" }, { path: group.listedPaths[1], newStem: "secondName" }] };
}

// One file name box with these name groups, then the exit box.
export function createNameAnswers(groups: FileNameGroup[]): Record<string, unknown[]> {
    // const answers: Record<string, unknown[]> = { "program:startLap": [createLap("nameFiles", { fileNameGroups: groups }), createLap("done")], "program:applyFileNamePicks": [{ leftForYouCount: 1 }], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    // const answers: Record<string, unknown[]> = { "program:startLap": [createLap("nameFiles", { fileNameGroups: groups }), createLap("done")], "program:applyFileNamePicks": [{ leftoverLines: [] }], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    const laps = [createSketchLap(SketchBlock.B_RENAME_FILES, { fileNameRename: true }), createSketchLap(SketchBlock.B_EXIT_DEBT_FIXING_LOOP)];
    const answers: Record<string, unknown[]> = { "program:startSketchLap": laps, "program:renameDebtFiles": [{ nameGroups: groups, leftoverLines: [] }], "program:applyFileNamePicks": [{ leftoverLines: [] }], "program:checkCodeChange": [createCodeChange(SketchBlock.B_RUN_IS_COMPLETE)] };
    for (const group of groups)
        answers[`file-names:${group.listedPaths[0]}`] = [createPicks(group)];
    return answers;
}
