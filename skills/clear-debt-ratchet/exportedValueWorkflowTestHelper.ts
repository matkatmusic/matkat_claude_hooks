// test-helpers Runs a filled exported value workflow with a fake agent.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { buildExportedValueWorkflow, type ValueBatch } from "./writeExportedValueWorkflow.ts";

interface ValueWorkflowTracker {
    events: string[];
    prompts: string[];
    inFlight: number;
    maxInFlight: number;
    agentTypes: (string | undefined)[];
}

interface ValueWorkflowRun extends Omit<ValueWorkflowTracker, "inFlight"> {
    // result: { fixedSourceCount: number; sourcesWithoutReport: string[]; leftForYouLines: string[] };
    result: { fixedSourceCount: number; sourcesWithoutReport: string[] };
}

export function createBatch(sourcePaths: string[]): ValueBatch {
    const batch: ValueBatch = [];
    for (const sourcePath of sourcePaths)
        batch.push([sourcePath, `${sourcePath}.prompt.md`]);
    return batch;
}

async function executeFakeAgent(tracker: ValueWorkflowTracker, pathsWithoutReport: string[], report: string, prompt: string, options: { label: string; agentType?: string }): Promise<string | null> {
    tracker.agentTypes.push(options.agentType);
    const sourcePath = options.label.slice("value:".length);
    tracker.events.push(`start ${sourcePath}`);
    tracker.prompts.push(prompt);
    tracker.inFlight = tracker.inFlight + 1;
    tracker.maxInFlight = Math.max(tracker.maxInFlight, tracker.inFlight);
    await sleep(5);
    tracker.inFlight = tracker.inFlight - 1;
    tracker.events.push(`end ${sourcePath}`);
    const hasNoReport = pathsWithoutReport.includes(sourcePath);
    if (hasNoReport)
        return null;
    return report;
}

async function executeInParallel(thunks: (() => Promise<unknown>)[]): Promise<unknown[]> {
    const promises: Promise<unknown>[] = [];
    for (const thunk of thunks)
        promises.push(thunk());
    return Promise.all(promises);
}

async function executeNothing(): Promise<void> {}

function logNothing(): void {}

function createWorkflowFunction(batches: ValueBatch[], maxHelpers: number): Function {
    const template = readFileSync(join(import.meta.dirname, "clearDebtExportedValues.workflow.js"), "utf8");
    const workflowBody = buildExportedValueWorkflow(template, batches, maxHelpers).replace("export const meta", "const meta");
    const AsyncFunction: FunctionConstructor = Object.getPrototypeOf(executeNothing).constructor;
    // return new AsyncFunction("agent", "parallel", "phase", "log", workflowBody);
    return new AsyncFunction("agent", "parallel", "phase", "log", "args", workflowBody);
}

export async function executeValueWorkflow(batches: ValueBatch[], maxHelpers: number, pathsWithoutReport: string[] = [], report = "done", args: unknown = undefined): Promise<ValueWorkflowRun> {
    const tracker: ValueWorkflowTracker = { events: [], prompts: [], inFlight: 0, maxInFlight: 0, agentTypes: [] };
    const fakeAgent = executeFakeAgent.bind(undefined, tracker, pathsWithoutReport, report);
    const workflowFunction = createWorkflowFunction(batches, maxHelpers);
    // const result = await workflowFunction(fakeAgent, executeInParallel, logNothing, logNothing);
    const result = await workflowFunction(fakeAgent, executeInParallel, logNothing, logNothing, args);
    return { result, events: tracker.events, prompts: tracker.prompts, maxInFlight: tracker.maxInFlight, agentTypes: tracker.agentTypes };
}
