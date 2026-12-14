// test-helpers
import { createCheck, createLap } from "./loopWorkflowTestHelper.ts";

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

export function createNameAnswers(groups: FileNameGroup[]): Record<string, unknown[]> {
    // const answers: Record<string, unknown[]> = { "program:startLap": [createLap("nameFiles", { fileNameGroups: groups }), createLap("done")], "program:applyFileNamePicks": [{ leftForYouCount: 1 }], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    const answers: Record<string, unknown[]> = { "program:startLap": [createLap("nameFiles", { fileNameGroups: groups }), createLap("done")], "program:applyFileNamePicks": [{ leftoverLines: [] }], "test-run": [{ hasPassed: true, failingTests: [] }], "program:checkLapLast": [createCheck()] };
    for (const group of groups)
        answers[`file-names:${group.listedPaths[0]}`] = [createPicks(group)];
    return answers;
}
