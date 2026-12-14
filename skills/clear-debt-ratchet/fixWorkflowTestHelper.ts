// test-helpers
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildFixWorkflow, type FixWorkflowValues } from "./writeFixWorkflow.ts";
async function executeNothing(): Promise<void> {}
function getAsyncFunctionConstructor(): FunctionConstructor {
    return Object.getPrototypeOf(executeNothing).constructor;
}
function logNothing(): void {}
interface WorkflowTracker {
    startedPaths: string[];
    prompts: string[];
    inFlight: number;
    maxInFlight: number;
    agentTypes: (string | undefined)[];
}
interface WorkflowResult {
    filesWithoutReport: string[];
    fixedFileCount: number;
    // leftForYouLines: string[];
}
interface WorkflowRun {
    result: WorkflowResult;
    startedPaths: string[];
    prompts: string[];
    maxInFlight: number;
    agentTypes: (string | undefined)[];
}
export function createValues(fixFiles: string[], maxHelpers: number, filesPerAgent = 1): FixWorkflowValues {
    const fixJobs: [string, string][] = [];
    for (const path of fixFiles)
        fixJobs.push([path, `${path}.prompt.md`]);
    return { fixJobs, maxHelpers, filesPerAgent };
}
export function createFilledWorkflow(values: FixWorkflowValues): string {
    const template = readFileSync(join(import.meta.dirname, "clearDebtFixFiles.workflow.js"), "utf8");
    return buildFixWorkflow(template, values);
}
async function executeFakeAgent(tracker: WorkflowTracker, pathsWithoutReport: string[], reportsByPath: Record<string, unknown>, prompt: string, options: { label: string; agentType?: string }): Promise<unknown> {
    tracker.agentTypes.push(options.agentType);
    const path = options.label.slice("fix:".length);
    tracker.startedPaths.push(path);
    tracker.prompts.push(prompt);
    tracker.inFlight = tracker.inFlight + 1;
    tracker.maxInFlight = Math.max(tracker.maxInFlight, tracker.inFlight);
    await new Promise((resolve) => setTimeout(resolve, 5));
    tracker.inFlight = tracker.inFlight - 1;
    const hasNoReport = pathsWithoutReport.includes(path);
    if (hasNoReport)
        return null;
    return reportsByPath[path] ?? "done";
}
async function executeInParallel(thunks: (() => Promise<unknown>)[]): Promise<unknown[]> {
    const promises: Promise<unknown>[] = [];
    for (const thunk of thunks)
        promises.push(thunk());
    return Promise.all(promises);
}
export async function executeWorkflow(values: FixWorkflowValues, pathsWithoutReport: string[] = [], reportsByPath: Record<string, unknown> = {}, args: unknown = undefined): Promise<WorkflowRun> {
    const workflowBody = createFilledWorkflow(values).replace("export const meta", "const meta");
    const tracker: WorkflowTracker = { startedPaths: [], prompts: [], inFlight: 0, maxInFlight: 0, agentTypes: [] };
    const fakeAgent = executeFakeAgent.bind(undefined, tracker, pathsWithoutReport, reportsByPath);
    const AsyncFunction = getAsyncFunctionConstructor();
    // // The filled copy gets no args.
    // const workflowFunction = new AsyncFunction("agent", "parallel", "phase", "log", workflowBody);
    // const result = await workflowFunction(fakeAgent, executeInParallel, logNothing, logNothing);
    // The sketch loop gives the scan lines in args.
    const workflowFunction = new AsyncFunction("agent", "parallel", "phase", "log", "args", workflowBody);
    const result = await workflowFunction(fakeAgent, executeInParallel, logNothing, logNothing, args);
    return { result, startedPaths: tracker.startedPaths, prompts: tracker.prompts, maxInFlight: tracker.maxInFlight, agentTypes: tracker.agentTypes };
}
