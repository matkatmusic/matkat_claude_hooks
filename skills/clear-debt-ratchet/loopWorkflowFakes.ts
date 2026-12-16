// test-helpers The fake agent, workflow and parallel functions that the loop workflow test helper hands to the workflow.
import { executeFakeClear, executeFakePrograms, listProgramCalls, popAgentAnswer, type ProgramCall } from "./loopWorkflowProgramFakes.ts";
import type { AgentOptions, LoopRun } from "./loopWorkflowTestHelper.ts";
import { assertSchemaAdmitsAValue } from "./loopWorkflowSchemaCheck.ts";

export interface LoopTracker extends Omit<LoopRun, "report"> {
    inFlight: number;
}

export function getAnswersFolder(): string {
    return "/repo/.claude_hooks/clear-debt-ratchet/answers";
}

// The program answers are stored in loopWorkflowProgramFakes.ts now.
// function storeProgramAnswer(resultsByPath: Record<string, unknown>, prompt: string, answer: unknown): unknown {
//     const hasNoFileAnswer = answer === null || (answer as Record<string, unknown>).hasProgramFailed === true;
//     if (hasNoFileAnswer)
//         return answer;
//     const callNumber = prompt.match(/runProgramOnce\.ts" (\d+) /)?.[1];
//     // Like runProgramOnce.ts: a file that exists stays.
//     resultsByPath[`${getAnswersFolder()}/${callNumber}.workflow.js`] ??= answer;
//     return { hasProgramFailed: false, programError: "" };
// }
//
// function executeFakeClear(resultsByPath: Record<string, unknown>, answer: unknown): unknown {
//     const hasNotRun = answer === null || (answer as Record<string, unknown>).hasProgramFailed === true;
//     if (hasNotRun)
//         return answer;
//     for (const scriptPath of Object.keys(resultsByPath)) {
//         const isAnswerFile = scriptPath.startsWith(getAnswersFolder());
//         if (isAnswerFile)
//             delete resultsByPath[scriptPath];
//     }
//     return answer;
// }

function addFakeAgentCall(tracker: LoopTracker, prompt: string, options: AgentOptions): void {
    tracker.calls.push(options.label);
    tracker.promptsByLabel[options.label] = prompt;
    tracker.optionsByLabel[options.label] = options;
    tracker.inFlight = tracker.inFlight + 1;
    tracker.maxInFlight = Math.max(tracker.maxInFlight, tracker.inFlight);
}

// Each label has a queue of answers. A program with no answer left is a fault of the test.
export async function executeFakeAgent(tracker: LoopTracker, answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown>, prompt: string, options: AgentOptions): Promise<unknown> {
    assertSchemaAdmitsAValue(options.schema);
    addFakeAgentCall(tracker, prompt, options);
    await new Promise((resolve) => setTimeout(resolve, 1));
    tracker.inFlight = tracker.inFlight - 1;
    // const answer = popAnswer(answersByLabel, options.label);
    // const isClear = options.label === "program:clearAnswers";
    // if (isClear)
    //     return executeFakeClear(resultsByPath, answer);
    // const isProgram = options.label.startsWith("program:");
    // if (isProgram)
    //     return storeProgramAnswer(resultsByPath, prompt, answer);
    // return answer;
    const calls = listProgramCalls(prompt);
    const answer = popAgentAnswer(answersByLabel, options.label, calls);
    // A dead agent runs no program.
    if (answer === null)
        return null;
    return executeFakeCommands(tracker, answersByLabel, resultsByPath, prompt, calls, answer);
}

function executeFakeCommands(tracker: LoopTracker, answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown>, prompt: string, calls: ProgramCall[], answer: unknown): unknown {
    const isClear = prompt.includes("removeProgramAnswers.ts");
    if (isClear) {
        const clearFailure = executeFakeClear(answersByLabel, resultsByPath);
        if (clearFailure !== undefined)
            return clearFailure;
    }
    // const failure = executeFakePrograms(tracker, answersByLabel, resultsByPath, calls, answer);
    const failure = executeFakePrograms(tracker, answersByLabel, resultsByPath, calls);
    if (failure === undefined)
        return answer;
    if (failure === null)
        return null;
    // A box agent reports a failed scan in scanResult.
    return { ...(failure as Record<string, unknown>), scanResult: "failed" };
}

// The leftover repair agent answers with fields, each other helper with text.
function getHelperAnswer(label: string): unknown {
    const isLeftoverRepair = label === "rename-leftovers";
    if (isLeftoverRepair)
        return { unrepairedNumbers: [], foundPlaces: [] };
    // A test agent with no queued answer records its run.
    const isSuiteRun = label === "test-run";
    if (isSuiteRun)
        // return { outcome: "complete" };
        return { outcome: "recorded" };
    return "done";
}

function getDefaultAnswer(label: string): unknown {
    const isClear = label === "program:clearAnswers";
    if (isClear)
        return { hasProgramFailed: false };
    const isBaseline = label === "program:recordTypeBaseline";
    if (isBaseline)
        // return { typeErrorsBeforeRunCount: 0 };
        return { missingTools: [] };
    // const isClose = label === "program:closeTmuxFolders";
    // if (isClose)
    //     return {};
    // These programs give no field that the tests need.
    const hasEmptyAnswer = ["program:closeTmuxFolders", "program:writeRunReport"].includes(label);
    if (hasEmptyAnswer)
        return {};
    // The exit box always runs the full suite: with no queued answer it passes and the run is complete.
    const isSuiteRecord = label === "program:recordFailingTests";
    if (isSuiteRecord)
        return { block: "B_RUN_IS_COMPLETE", failingTests: [], groups: [] };
    const isCodeCheck = label === "program:checkCodeChange";
    if (isCodeCheck)
        return { testStepLines: [], submodulesWithoutTestCommand: [] };
    const isProgram = label.startsWith("program:");
    if (isProgram)
        throw new Error(`The test gave no answer for ${label}`);
    // return "done";
    return getHelperAnswer(label);
}

export function popAnswer(answersByLabel: Record<string, unknown[]>, label: string): unknown {
    const answers = answersByLabel[label] ?? [];
    if (answers.length > 0) {
        const answer = answers.shift();
        if (answer instanceof Error)
            throw answer;
        return answer;
    }
    return getDefaultAnswer(label);
}

export async function executeFakeWorkflow(tracker: LoopTracker, resultsByPath: Record<string, unknown>, answersByLabel: Record<string, unknown[]>, reference: { scriptPath: string }, args?: unknown): Promise<unknown> {
    tracker.argsByScript[reference.scriptPath] = args;
    // A child workflow that gives 'ran' has an agent that ran the scan of its args.
    const result = resultsByPath[reference.scriptPath] as { scanResult?: string } | undefined;
    if (result?.scanResult === "ran")
        executeFakePrograms(tracker, answersByLabel, resultsByPath, listProgramCalls((args as { scanLines: string[] }).scanLines.join("\n")));
    // Reading an answer file is part of its program call, so it is not a call of its own.
    const isAnswerFile = reference.scriptPath.startsWith(getAnswersFolder());
    if (!isAnswerFile)
        tracker.calls.push(`workflow:${reference.scriptPath}`);
    return resultsByPath[reference.scriptPath];
}

// Like the real parallel: a thunk that throws gives null.
export async function executeInParallel(thunks: (() => Promise<unknown>)[]): Promise<unknown[]> {
    const promises: Promise<unknown>[] = [];
    for (const thunk of thunks)
        promises.push(thunk());
    const results: unknown[] = [];
    for (const settled of await Promise.allSettled(promises))
        results.push(settled.status === "fulfilled" ? settled.value : null);
    return results;
}
