// test-helpers The fake runs of the programs that one agent prompt calls.
import { getAnswersFolder, popAnswer, type LoopTracker } from "./loopWorkflowFakes.ts";

export interface ProgramCall {
    isThen: boolean;
    callNumber: string;
    name: string;
    queueLabel: string;
}

export function listProgramCalls(prompt: string): ProgramCall[] {
    const calls: ProgramCall[] = [];
    for (const match of prompt.matchAll(/(runProgramOnce\.ts"|--then) (\d+) "[^"]*\/(\w+)\.ts"([^\n]*?)(?= && | --then |$)/gm)) {
        const [, marker, callNumber, name, programArguments] = match;
        const lacksCallNumber = name === "startSketchLap" && !programArguments.endsWith(` ${callNumber}`);
        if (lacksCallNumber)
            throw new Error(`The scan command does not end with its call number ${callNumber}: ${programArguments}`);
        // This one label differs from its program file name.
        const queueName = name === "tmuxFolders" ? "closeTmuxFolders" : name;
        calls.push({ isThen: marker === "--then", callNumber, name, queueLabel: `program:${queueName}` });
    }
    return calls;
}

export function isFailedRun(answer: unknown): boolean {
    return answer === null || (answer as Record<string, unknown>).hasProgramFailed === true;
}

// The queue of the clear and of a program in the prompt is not the queue of the agent.
function isQueueOfPrograms(calls: ProgramCall[], label: string): boolean {
    for (const call of calls) {
        if (call.queueLabel === label)
            return true;
    }
    return label === "program:clearAnswers";
}

// A program agent has its own queue only when no program of its prompt uses that label.
export function popAgentAnswer(answersByLabel: Record<string, unknown[]>, label: string, calls: ProgramCall[]): unknown {
    const isProgram = label.startsWith("program:");
    if (!isProgram)
        return popAnswer(answersByLabel, label);
    const isProgramQueue = isQueueOfPrograms(calls, label);
    const hasQueued = !isProgramQueue && (answersByLabel[label]?.length ?? 0) > 0;
    if (hasQueued)
        return popAnswer(answersByLabel, label);
    return { hasProgramFailed: false, programError: "" };
}

// Like removeProgramAnswers.ts. Gives the answer of a clear that did not run, else undefined.
export function executeFakeClear(answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown>): unknown {
    const answer = popAnswer(answersByLabel, "program:clearAnswers");
    const isFailed = isFailedRun(answer);
    if (isFailed)
        return answer;
    for (const scriptPath of Object.keys(resultsByPath)) {
        const isAnswerFile = scriptPath.startsWith(getAnswersFolder());
        if (isAnswerFile)
            delete resultsByPath[scriptPath];
    }
    return undefined;
}

function getAnswerPath(call: ProgramCall): string {
    return `${getAnswersFolder()}/${call.callNumber}.workflow.js`;
}

// Gives the answer of a call that did not run, else undefined.
function executeFakeProgram(tracker: LoopTracker, answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown>, call: ProgramCall): unknown {
    // Like runProgramOnce.ts: a call with an answer file does not run again.
    const hasAnswerFile = getAnswerPath(call) in resultsByPath;
    if (hasAnswerFile)
        return undefined;
    const answer = popAnswer(answersByLabel, call.queueLabel);
    const isFailed = isFailedRun(answer);
    if (isFailed)
        return answer;
    resultsByPath[getAnswerPath(call)] = answer;
    tracker.programs.push(call.name);
    return undefined;
}

// Runs the programs one after the other. Gives the answer of the first one that did not run, else undefined.
// export function executeFakePrograms(tracker: LoopTracker, answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown>, calls: ProgramCall[], _agentAnswer: unknown): unknown {
export function executeFakePrograms(tracker: LoopTracker, answersByLabel: Record<string, unknown[]>, resultsByPath: Record<string, unknown>, calls: ProgramCall[]): unknown {
    let previousAnswer: Record<string, unknown> = {};
    // The test agent has no outcome that stops after the first program now.
    // const isComplete = (agentAnswer as Record<string, unknown>).outcome === "complete";
    // for (const call of isComplete ? calls.slice(0, 1) : calls) {
    for (const call of calls) {
        const isSkipped = call.isThen && previousAnswer.needsAgent !== false;
        if (isSkipped)
            break;
        const failure = executeFakeProgram(tracker, answersByLabel, resultsByPath, call);
        const hasFailure = failure !== undefined;
        if (hasFailure)
            return failure;
        previousAnswer = resultsByPath[getAnswerPath(call)] as Record<string, unknown>;
    }
    return undefined;
}
