// test-helpers

import { readFileSync } from "node:fs";
import { executeFakeAgent, executeFakeWorkflow, executeInParallel } from "./loopWorkflowFakes.ts";
import { createTracker } from "./loopWorkflowTestHelper.ts";
import { buildLoopWorkflow } from "./writeLoopWorkflow.ts";

// The part with the loop is left out, so nothing runs until the given call.
function buildRenamePart(call: string, filesPerAgent: number): string {
    // const template = readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopJobs.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8");
    // const template = readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopJobs.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopPlaces.workflow.js`, "utf8");
    const template = readFileSync(`${import.meta.dirname}/clearDebtLoop.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopPrograms.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopJobs.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopRename.workflow.js`, "utf8") + readFileSync(`${import.meta.dirname}/clearDebtLoopPlaces.workflow.js`, "utf8");
    const filled = buildLoopWorkflow(template, { maxHelpers: 2, filesPerAgent, skillFolder: "/skill", repoRoot: "/repo" });
    return `${filled.replace("export const meta", "const meta")}\nreturn await ${call}`;
}

function logNothing(): void {}

export async function executeRenamePart(call: string, answersByLabel: Record<string, unknown[]>, filesPerAgent = 1): Promise<{ result: unknown; calls: string[]; promptsByLabel: Record<string, string> }> {
    const tracker = createTracker();
    const resultsByPath: Record<string, unknown> = {};
    const AsyncFunction = Object.getPrototypeOf(executeRenamePart).constructor;
    const workflowFunction = new AsyncFunction("agent", "parallel", "phase", "log", "workflow", buildRenamePart(call, filesPerAgent));
    const result = await workflowFunction(executeFakeAgent.bind(undefined, tracker, answersByLabel, resultsByPath), executeInParallel, logNothing, logNothing, executeFakeWorkflow.bind(undefined, tracker, resultsByPath, answersByLabel));
    return { result, calls: tracker.calls, promptsByLabel: tracker.promptsByLabel };
}
