// test-helpers
// Runs the filled prune workflow with a fake agent and a fake parallel.
import { setTimeout } from "node:timers/promises";
import type { TestChunk } from "./listTestChunks.ts";
import { buildPruneWorkflow, readPruneTemplate } from "./writePruneWorkflow.ts";

export interface WorkflowRun {
    report: { chunks: number; proposed: number; judged: number; failedChunks: number[] };
    labels: string[];
    prompts: string[];
    maxInFlight: number;
    workerCount: number;
}

// The prune count of a chunk is null when its proposing agent dies.
export interface FakeValues {
    chunkCount: number;
    maxAgents: number;
    pruneCounts?: Record<number, number | null>;
    deadJudges?: number[];
    unwrittenJudges?: number[];
}

export function createChunks(chunkCount: number): TestChunk[] {
    const chunks: TestChunk[] = [];
    for (let index = 0; index < chunkCount; index++)
        chunks.push({ files: [{ file: `t${index}.test.ts`, titles: [`test_${index}`] }] });
    return chunks;
}

async function executeFakeAgent(run: WorkflowRun, inFlight: { count: number }, values: FakeValues, prompt: string, options: { label: string }): Promise<unknown> {
    run.labels.push(options.label);
    run.prompts.push(prompt);
    inFlight.count++;
    run.maxInFlight = Math.max(run.maxInFlight, inFlight.count);
    await setTimeout(1);
    inFlight.count--;
    const [kind, index] = options.label.split(":");
    const isJudge = kind === "judge";
    const isDeadJudge = values.deadJudges?.includes(Number(index)) ?? false;
    if (isJudge)
        return isDeadJudge ? null : { verdictFileWritten: !values.unwrittenJudges?.includes(Number(index)) };
    const pruneCount = values.pruneCounts?.[Number(index)];
    return pruneCount === null ? null : { pruneCount: pruneCount ?? 0 };
}

async function executeInParallel(run: WorkflowRun, thunks: (() => Promise<unknown>)[]): Promise<void> {
    run.workerCount = thunks.length;
    const results: Promise<unknown>[] = [];
    for (const thunk of thunks)
        results.push(thunk());
    await Promise.all(results);
}

async function executeNothing(): Promise<void> {}
function getAsyncFunctionConstructor(): FunctionConstructor {
    return Object.getPrototypeOf(executeNothing).constructor;
}

export function buildTestWorkflow(chunks: TestChunk[], maxAgents: number): string {
    return buildPruneWorkflow(readPruneTemplate(), { chunks, maxAgents, verdictsFolder: "/out/verdicts", repoRoot: "/repo" });
}

export async function executePruneWorkflow(values: FakeValues): Promise<WorkflowRun> {
    const body = buildTestWorkflow(createChunks(values.chunkCount), values.maxAgents).replace("export const meta", "const meta");
    const run: WorkflowRun = { report: { chunks: 0, proposed: 0, judged: 0, failedChunks: [] }, labels: [], prompts: [], maxInFlight: 0, workerCount: 0 };
    const AsyncFunction = getAsyncFunctionConstructor();
    const workflowFunction = new AsyncFunction("agent", "parallel", body);
    run.report = await workflowFunction(executeFakeAgent.bind(undefined, run, { count: 0 }, values), executeInParallel.bind(undefined, run));
    return run;
}
