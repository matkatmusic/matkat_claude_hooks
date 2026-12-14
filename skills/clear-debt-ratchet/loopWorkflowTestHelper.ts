// test-helpers Runs the filled loop workflow with fake agent, workflow and parallel functions.
import { buildLoopWorkflow, readLoopTemplate } from "./writeLoopWorkflow.ts";
import { executeFakeAgent, executeFakeWorkflow, executeInParallel, getAnswersFolder, type LoopTracker } from "./loopWorkflowFakes.ts";

export interface LoopReport {
    lapCount: number | null;
    action: string | null;
    total: number | null;
    failedRenames: unknown[];
    reason: string | null;
    failingTestsOfLastTestRun: string[];
    testNote: string | null;
    // leftForYouCount: number;
    // leftForYouPath: string;
    unrepairedPlaces: string[];
    stuckItems: string[];
    hasSuiteRun: boolean;
    filesWithDebtCount: number;
    debtLogPath: string | null;
    filesWithoutReport: string[];
    // openProblems: unknown[];
    openProblemsCount: number;
    openProblemsPath: string | null;
    typeErrorsBeforeRunCount: number | null;
    hasNoTestRun: boolean;
    deadAgent: string | null;
    failedProgram: { name: string; error: string } | null;
    submodulesWithoutTestCommand: string[];
    stopBlock: string | null;
    failingTests: { file: string; name: string }[];
    changedFilesCount: number;
    changedFilesPath: string;
    debtCounts: Record<string, number>;
    remainingDebtPath: string;
    lostTests: string[];
    missingTools: string[];
}

export interface LoopRun {
    report: LoopReport;
    calls: string[];
    promptsByLabel: Record<string, string>;
    optionsByLabel: Record<string, AgentOptions>;
    maxInFlight: number;
    logs: string[];
    // The program files that ran, in order.
    programs: string[];
    argsByScript: Record<string, unknown>;
}

export interface ObjectSchema {
    properties: Record<string, ObjectSchema>;
    required: string[];
    items: ObjectSchema;
}

export interface AgentOptions {
    label: string;
    model?: string;
    effort?: string;
    schema?: ObjectSchema;
    agentType?: string;
}

async function executeNothing(): Promise<void> {}
function getAsyncFunctionConstructor(): FunctionConstructor {
    return Object.getPrototypeOf(executeNothing).constructor;
}

function logNothing(): void {}
function addLog(tracker: LoopTracker, line: string): void {
    tracker.logs.push(line);
}

// export async function executeLoopWorkflow(answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown> = {}, maxHelpers = 2, onlyPhase = ""): Promise<LoopRun> {
export async function executeLoopWorkflow(answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown> = {}, maxHelpers = 2): Promise<LoopRun> {
    // const filled = buildLoopWorkflow(readLoopTemplate(),{ maxHelpers, filesPerAgent: 1, skillFolder: "/skill", repoRoot: "/repo", onlyPhase });
    const filled = buildLoopWorkflow(readLoopTemplate(),{ maxHelpers, filesPerAgent: 1, skillFolder: "/skill", repoRoot: "/repo" });
    const body = filled.replace("export const meta", "const meta");
    const tracker: LoopTracker = createTracker();
    const AsyncFunction = getAsyncFunctionConstructor();
    const workflowFunction = new AsyncFunction("agent", "parallel", "phase", "log", "workflow", body);
    const report = await workflowFunction(executeFakeAgent.bind(undefined, tracker, answersByLabel, resultsByPath), executeInParallel, logNothing, addLog.bind(undefined, tracker), executeFakeWorkflow.bind(undefined, tracker, resultsByPath, answersByLabel));
    return { report, calls: tracker.calls, promptsByLabel: tracker.promptsByLabel, optionsByLabel: tracker.optionsByLabel, maxInFlight: tracker.maxInFlight, logs: tracker.logs, programs: tracker.programs, argsByScript: tracker.argsByScript };
}

// export function getAnswersFolder(): string {
//     return "/repo/.claude_hooks/clear-debt-ratchet/answers";
// }
export { getAnswersFolder };

// The command of program:start: the clear is left out, the fake runs the two programs.
export function getStartPrompt(): string {
    return `bun "/skill/runProgramOnce.ts" 1 "/skill/recordTypeBaseline.ts" && bun "/skill/runProgramOnce.ts" 2 "/skill/startSketchLap.ts" 2 1 '[]' 2`;
}

export function createTracker(): LoopTracker {
    return { calls: [], promptsByLabel: {}, optionsByLabel: {}, maxInFlight: 0, inFlight: 0, logs: [], programs: [], argsByScript: {} };
}

export function createLap(action: string, extraFields: Record<string, unknown> = {}): Record<string, unknown> {
    return { action, total: 3, reason: "", filesWithDebtCount: 0, debtLogPath: "/logs/repo.json", lapCount: 1, testStepLines: [], submodulesWithoutTestCommand: [], ...extraFields };
}

export { createFailingTest, createRecord, createRecordFromGroups, createTestChunk, createTestJob } from "./loopRecordTestHelper.ts";

// The answer of a runner whose program exited with a non-zero code. The other fields are empty.
export function createProgramFailure(error: string): Record<string, unknown> {
    return { hasProgramFailed: true, programError: error, action: "stop", total: 0, repairJobs: [], isSameAsLastRun: false, failingTests: [], groups: [] };
}

export function createCheck(...problemFiles: string[]): Record<string, unknown> {
    const repairJobs: { filePath: string; problems: string[] }[] = [];
    for (const filePath of problemFiles)
        repairJobs.push({ filePath, problems: ["line 1: broken"] });
    return { typeErrorCount: repairJobs.length, loadFailureCount: 0, repairJobs };
}
