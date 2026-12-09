// Runs the filled loop workflow with fake agent, workflow and parallel functions.
import type { FailingTest, TestRepairJob } from "./listTestRepairBatches.ts";
import { buildLoopWorkflow, readLoopTemplate } from "./writeLoopWorkflow.ts";

export interface LoopReport {
    lapCount: number | null;
    action: string | null;
    failedRenames: unknown[];
    reason: string | null;
    failingTestsOfLastTestRun: string[];
    testNote: string | null;
    leftForYou: string[];
    filesWithoutReport: string[];
    openProblems: unknown[];
    hasNoTestRun: boolean;
    deadAgent: string | null;
}

export interface LoopRun {
    report: LoopReport;
    calls: string[];
    promptsByLabel: Record<string, string>;
    optionsByLabel: Record<string, AgentOptions>;
    maxInFlight: number;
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
}

interface LoopTracker extends Omit<LoopRun, "report"> {
    inFlight: number;
}

async function executeNothing(): Promise<void> {}
function getAsyncFunctionConstructor(): FunctionConstructor {
    return Object.getPrototypeOf(executeNothing).constructor;
}

// Each label has a queue of answers. A program with no answer left is a fault of the test.
async function executeFakeAgent(tracker: LoopTracker, answersByLabel: Record<string, unknown[]>, prompt: string, options: AgentOptions): Promise<unknown> {
    tracker.calls.push(options.label);
    tracker.promptsByLabel[options.label] = prompt;
    tracker.optionsByLabel[options.label] = options;
    tracker.inFlight = tracker.inFlight + 1;
    tracker.maxInFlight = Math.max(tracker.maxInFlight, tracker.inFlight);
    await new Promise((resolve) => setTimeout(resolve, 1));
    tracker.inFlight = tracker.inFlight - 1;
    return popAnswer(answersByLabel, options.label);
}

function popAnswer(answersByLabel: Record<string, unknown[]>, label: string): unknown {
    const answers = answersByLabel[label] ?? [];
    if (answers.length > 0) {
        const answer = answers.shift();
        if (answer instanceof Error)
            throw answer;
        return answer;
    }
    const isProgram = label.startsWith("program:");
    if (isProgram)
        throw new Error(`The test gave no answer for ${label}`);
    return "done";
}

async function executeFakeWorkflow(tracker: LoopTracker, resultsByPath: Record<string, unknown>, reference: { scriptPath: string }): Promise<unknown> {
    tracker.calls.push(`workflow:${reference.scriptPath}`);
    return resultsByPath[reference.scriptPath];
}

// Like the real parallel: a thunk that throws gives null.
async function executeInParallel(thunks: (() => Promise<unknown>)[]): Promise<unknown[]> {
    const promises: Promise<unknown>[] = [];
    for (const thunk of thunks)
        promises.push(thunk());
    const results: unknown[] = [];
    for (const settled of await Promise.allSettled(promises))
        results.push(settled.status === "fulfilled" ? settled.value : null);
    return results;
}

function logNothing(): void {}

export async function executeLoopWorkflow(answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown> = {}, maxHelpers = 2): Promise<LoopRun> {
    const filled = buildLoopWorkflow(readLoopTemplate(),{ maxHelpers, filesPerAgent: 1, skillFolder: "/skill", repoRoot: "/repo" });
    const body = filled.replace("export const meta", "const meta");
    const tracker: LoopTracker = { calls: [], promptsByLabel: {}, optionsByLabel: {}, inFlight: 0, maxInFlight: 0 };
    const AsyncFunction = getAsyncFunctionConstructor();
    const workflowFunction = new AsyncFunction("agent", "parallel", "phase", "log", "workflow", body);
    const report = await workflowFunction(executeFakeAgent.bind(undefined, tracker, answersByLabel), executeInParallel, logNothing, logNothing, executeFakeWorkflow.bind(undefined, tracker, resultsByPath));
    return { report, calls: tracker.calls, promptsByLabel: tracker.promptsByLabel, optionsByLabel: tracker.optionsByLabel, maxInFlight: tracker.maxInFlight };
}

export function createLap(action: string, extraFields: Record<string, unknown> = {}): Record<string, unknown> {
    return { action, total: 3, leftForYou: [], reason: "", filesWithDebt: [], lapCount: 1, ...extraFields };
}

// One failing test as the test-run agent reports it, in the file name.test.ts of /repo.
export function createFailingTest(name: string): FailingTest {
    return { file: `/repo/${name}.test.ts`, name };
}

// One test repair job: a test file with one failing test, and the files that it shares.
export function createTestJob(name: string, ...sharedFiles: string[]): TestRepairJob {
    const sourcePath = `/repo/${name}.test.ts`;
    return { sourcePath, testNames: [name], fileSet: [sourcePath, ...sharedFiles] };
}

// The answer of the record program: the jobs of each batch share no file.
export function createRecord(isSameAsLastRun: boolean, ...batches: TestRepairJob[][]): Record<string, unknown> {
    const failingTests: string[] = [];
    for (const batch of batches) {
        for (const job of batch)
            failingTests.push(...job.testNames);
    }
    return { isSameAsLastRun, failingTests, batches };
}

export function createCheck(...problemFiles: string[]): Record<string, unknown> {
    const repairJobs: { filePath: string; problems: string[] }[] = [];
    for (const filePath of problemFiles)
        repairJobs.push({ filePath, problems: ["line 1: broken"] });
    return { typeErrorCount: repairJobs.length, loadFailureCount: 0, repairJobs };
}
