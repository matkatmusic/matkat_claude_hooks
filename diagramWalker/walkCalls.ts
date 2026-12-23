// Walks a run file across Call blocks. The last state is the diagram of the walk.
import { readFileSync } from "node:fs";
// import { homedir } from "node:os";
// import { dirname, join, resolve } from "node:path";
import { dirname } from "node:path";
import { getNotePath } from "./notePath.ts";
import { parseDiagram, parseNameList, type Block, type Diagram } from "./parseDiagram.ts";
import { EndKind, executeNextStep, executeWalkToStop, StopKind, type AgentInput, type Stop } from "./walkSteps.ts";
import { createWalkState, type WalkState } from "./walkState.ts";

function readDiagram(diagramPath: string): Diagram {
    return parseDiagram(readFileSync(diagramPath, "utf8"));
}

function getSavedLines(state: WalkState, name: string): string[] {
    const lines = state.savedValues[name];
    if (lines === undefined)
        throw new Error(`There is no saved value named ${name}`);
    return lines;
}

// A disabled Call opens no diagram. The returns: names of the called diagram get an empty list.
function markDisabledCallPassed(callerState: WalkState, callBlock: Block, calleeDiagram: Diagram, passedDisabledLines: string[]): void {
    for (const calleeBlock of Object.values(calleeDiagram.blocks)) {
        for (const name of parseNameList(calleeBlock.notes.returns ?? ""))
            callerState.savedValues[name] = [];
    }
    callerState.savedValues.lastCallEnd = [EndKind.Complete];
    callerState.savedValues.lastCallResult = [];
    // console.log(`Disabled block ${callBlock.id} is passed`);
    passedDisabledLines.push(`Disabled block ${callBlock.id} is passed`);
    callerState.currentBlock = callBlock.nextIds[0];
}

function pushCalledDiagram(runFile: WalkState[], passedDisabledLines: string[]): void {
    const callerState = runFile[runFile.length - 1];
    const callBlock = readDiagram(callerState.diagramPath).blocks[callerState.currentBlock];
    // const calleePath = resolve(dirname(callerState.diagramPath), (callBlock.notes.call ?? "").split("\n")[0].trim());
    const callText = (callBlock.notes.call ?? "").split("\n")[0].trim();
    // const calleePath = resolve(dirname(callerState.diagramPath), callText.startsWith("~/") ? join(homedir(), callText.slice(2)) : callText);
    const calleePath = getNotePath(dirname(callerState.diagramPath), callText);
    const calleeDiagram = readDiagram(calleePath);
    if (!callBlock.enabled) {
        markDisabledCallPassed(callerState, callBlock, calleeDiagram, passedDisabledLines);
        return;
    }
    const calleeState = createWalkState(calleePath, calleeDiagram.enterId);
    for (const name of parseNameList(callBlock.notes.passes ?? ""))
        calleeState.savedValues[name] = [...getSavedLines(callerState, name)];
    runFile.push(calleeState);
}

function popCalledDiagram(runFile: WalkState[], exitStop: Stop): void {
    const calleeState = runFile.pop() as WalkState;
    const callerState = runFile[runFile.length - 1];
    const exitBlock = readDiagram(calleeState.diagramPath).blocks[exitStop.blockId];
    callerState.savedValues.lastCallEnd = [exitStop.endKind as string];
    callerState.savedValues.lastCallResult = exitStop.instruction.split("\n");
    for (const name of parseNameList(exitBlock.notes.returns ?? ""))
        callerState.savedValues[name] = [...getSavedLines(calleeState, name)];
    const callBlock = readDiagram(callerState.diagramPath).blocks[callerState.currentBlock];
    callerState.currentBlock = callBlock.nextIds[0];
}

function executeLastStateToStop(runFile: WalkState[]): Stop {
    const state = runFile[runFile.length - 1];
    return executeWalkToStop(readDiagram(state.diagramPath), state, dirname(state.diagramPath));
}

// True for a Call stop and for an exit of a called diagram.
function isCallBoundary(runFile: WalkState[], stop: Stop): boolean {
    if (stop.kind === StopKind.Call)
        return true;
    return stop.kind === StopKind.Exit && runFile.length > 1;
}

// A Call stop starts the called diagram. An exit of a called diagram goes back to the caller.
function executeCallBoundary(runFile: WalkState[], stop: Stop, passedDisabledLines: string[]): Stop {
    if (stop.kind === StopKind.Call)
        pushCalledDiagram(runFile, passedDisabledLines);
    else
        popCalledDiagram(runFile, stop);
    const nextStop = executeLastStateToStop(runFile);
    passedDisabledLines.push(...(nextStop.passedDisabledLines ?? []));
    return nextStop;
}

function executeStopsAcrossCalls(runFile: WalkState[], firstStop: Stop): Stop {
    let stop = firstStop;
    const passedDisabledLines: string[] = [...(firstStop.passedDisabledLines ?? [])];
    while (isCallBoundary(runFile, stop))
        stop = executeCallBoundary(runFile, stop, passedDisabledLines);
    if (passedDisabledLines.length > 0)
        stop.passedDisabledLines = passedDisabledLines;
    return stop;
}

export function executeRunFileToStop(runFile: WalkState[]): Stop {
    return executeStopsAcrossCalls(runFile, executeLastStateToStop(runFile));
}

export function executeRunFileNextStep(runFile: WalkState[], finishedBlockId: string, choice?: string, agentInput?: AgentInput): Stop {
    const state = runFile[runFile.length - 1];
    const diagram = readDiagram(state.diagramPath);
    const nextStop = executeNextStep(diagram, state, dirname(state.diagramPath), finishedBlockId, choice, agentInput);
    return executeStopsAcrossCalls(runFile, nextStop);
}
