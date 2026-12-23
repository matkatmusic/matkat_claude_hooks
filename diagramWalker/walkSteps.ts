// Walks the diagram until a block needs the agent, and moves on when the agent has finished a block.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { getNoteFileText, getNotePath } from "./notePath.ts";
import { computeCheckAnswer } from "./computeCheckAnswer.ts";
import { executeCommandLine } from "./executeCommandLine.ts";
import { fillSavedValues } from "./fillSavedValues.ts";
import { CheckKind, parseCheckText } from "./parseCheckText.ts";
import { BlockClass, Keyword, parseNameList, type Block, type Diagram } from "./parseDiagram.ts";
import type { WalkState } from "./walkState.ts";

export enum StopKind {
    Agent = "agent",
    Ask = "ask",
    Exit = "exit",
    Call = "call",
}

export enum EndKind {
    Complete = "complete",
    Stopped = "stopped",
}

export interface Stop {
    kind: StopKind;
    blockId: string;
    instruction: string;
    choices: string[];
    endKind?: EndKind;
    savesNames?: string[];
    noFitChoice?: string;
    passedDisabledLines?: string[];
}

// What the agent gives with the next command, after the choice.
export interface AgentInput {
    reason?: string;
    values?: Record<string, unknown>;
}

function readNote(block: Block, keyword: Keyword): string {
    const note = block.notes[keyword];
    if (note === undefined)
        throw new Error(`Block ${block.id} has no ${keyword}: line`);
    return note;
}

function readOnlyNextId(block: Block): string {
    if (block.nextIds.length !== 1)
        throw new Error(`Block ${block.id} needs exactly one arrow out, and has ${block.nextIds.length}`);
    return block.nextIds[0];
}

function listChoiceLabels(diagram: Diagram, decision: Block): string[] {
    const labels: string[] = [];
    for (const choiceId of decision.nextIds)
        labels.push(diagram.blocks[choiceId].label);
    return labels;
}

function findNoFitChoiceLabel(diagram: Diagram, decision: Block): string | undefined {
    for (const choiceId of decision.nextIds) {
        const isNoFitChoice = diagram.blocks[choiceId].className === BlockClass.NoFitPath;
        if (isNoFitChoice)
            return diagram.blocks[choiceId].label;
    }
    return undefined;
}

function selectChoiceBlock(diagram: Diagram, decision: Block, choiceText: string): Block {
    for (const choiceId of decision.nextIds) {
        if (diagram.blocks[choiceId].label === choiceText)
            return diagram.blocks[choiceId];
    }
    throw new Error(`The choice ${choiceText} is not one of the allowed choices. allowed choices: ${listChoiceLabels(diagram, decision).join(", ")}`);
}

function computeExitStop(block: Block, state: WalkState, endKind: EndKind): Stop {
    const instruction = fillSavedValues(readNote(block, Keyword.Result), state.savedValues);
    return { kind: StopKind.Exit, blockId: block.id, instruction, choices: [], endKind };
}

// The work of an Agent-task is the text of its prompt: file.
function readAgentText(block: Block, diagramPath: string): string {
    // if (block.notes.prompt === undefined)
    //     return readNote(block, Keyword.Do);
    return readFileSync(getNotePath(dirname(diagramPath), getNoteFileText(readNote(block, Keyword.Prompt))), "utf8").trim();
}

function computeAgentStop(block: Block, state: WalkState): Stop {
    // const instruction = fillSavedValues(readNote(block, Keyword.Do), state.savedValues);
    const instruction = fillSavedValues(readAgentText(block, state.diagramPath), state.savedValues);
    const savesNames = parseNameList(block.notes.saves ?? "");
    return { kind: StopKind.Agent, blockId: block.id, instruction, choices: [], savesNames: savesNames.length === 0 ? undefined : savesNames };
}

function computeAskStop(diagram: Diagram, block: Block, state: WalkState): Stop {
    const instruction = fillSavedValues(readNote(block, Keyword.Ask), state.savedValues);
    return { kind: StopKind.Ask, blockId: block.id, instruction, choices: listChoiceLabels(diagram, block), noFitChoice: findNoFitChoiceLabel(diagram, block) };
}

function computeStop(diagram: Diagram, block: Block, state: WalkState): Stop | undefined {
    if (block.className === BlockClass.AgentTask)
        return computeAgentStop(block, state);
    if (block.className === BlockClass.Call)
        return { kind: StopKind.Call, blockId: block.id, instruction: "", choices: [] };
    if (block.notes.ask !== undefined)
        return computeAskStop(diagram, block, state);
    if (block.className === BlockClass.ExitComplete)
        return computeExitStop(block, state, EndKind.Complete);
    if (block.className === BlockClass.ExitStopped)
        return computeExitStop(block, state, EndKind.Stopped);
    return undefined;
}

function removeSeenLists(diagram: Diagram, name: string, state: WalkState): void {
    for (const block of Object.values(diagram.blocks)) {
        const check = block.notes.check === undefined ? undefined : parseCheckText(block.notes.check.trim());
        const isSeenCheckOfName = check?.kind === CheckKind.SeenBefore && check.savedValueName === name;
        if (isSeenCheckOfName)
            delete state.seenLists[block.id];
    }
}

function removeForgottenValues(diagram: Diagram, block: Block, state: WalkState): void {
    for (const name of parseNameList(block.notes.forgets ?? "")) {
        delete state.savedValues[name];
        removeSeenLists(diagram, name, state);
    }
}

function executeCommandBlock(diagram: Diagram, block: Block, state: WalkState, folder: string): string {
    const limitSeconds = Number(readNote(block, Keyword.Limit));
    // const lines = executeCommandLine(readNote(block, Keyword.Run), state.savedValues, folder, limitSeconds);
    const argLines = block.notes.arg === undefined ? [] : block.notes.arg.split("\n");
    const lines = executeCommandLine(readNote(block, Keyword.Run), state.savedValues, folder, limitSeconds, argLines);
    const savedName = block.notes.saves;
    if (savedName !== undefined)
        state.savedValues[savedName] = lines;
    removeForgottenValues(diagram, block, state);
    return readOnlyNextId(block);
}

function executeCheckBlock(diagram: Diagram, block: Block, state: WalkState): string {
    const isYes = computeCheckAnswer(readNote(block, Keyword.Check), block.id, state, diagram);
    const choiceBlock = selectChoiceBlock(diagram, block, isYes ? "Yes" : "No");
    return readOnlyNextId(choiceBlock);
}

function readDisabledRoute(decision: Block): string {
    const route = decision.routeWhenDisabled;
    const isBadRoute = route === undefined || !decision.nextIds.includes(route);
    if (isBadRoute)
        throw new Error(`Block ${decision.id} is disabled and needs a routeWhenDisabled that is one of its choice blocks`);
    return route;
}

// A disabled Command or Agent-task saves an empty list for each saves: name. A disabled Decision takes its routeWhenDisabled.
function executeDisabledBlockStep(diagram: Diagram, block: Block, state: WalkState, passedDisabledLines: string[]): string {
    if (block.className === BlockClass.Decision) {
        const route = readDisabledRoute(block);
        // console.log(`Disabled block ${block.id} goes to ${route}`);
        passedDisabledLines.push(`Disabled block ${block.id} goes to ${route}`);
        return route;
    }
    for (const name of parseNameList(block.notes.saves ?? ""))
        state.savedValues[name] = [];
    removeForgottenValues(diagram, block, state);
    // console.log(`Disabled block ${block.id} is passed`);
    passedDisabledLines.push(`Disabled block ${block.id} is passed`);
    return readOnlyNextId(block);
}

// Gives the id of the next block.
function executeBlockStep(diagram: Diagram, block: Block, state: WalkState, folder: string): string {
    if (block.className === BlockClass.Command)
        return executeCommandBlock(diagram, block, state, folder);
    if (block.className === BlockClass.Decision)
        return executeCheckBlock(diagram, block, state);
    return readOnlyNextId(block);
}

function countDecisionVisit(block: Block, state: WalkState): void {
    if (block.className === BlockClass.Decision)
        state.visitCounts[block.id] = (state.visitCounts[block.id] ?? 0) + 1;
}

// Passes one block. Gives the stop when the block needs the agent.
function executeBlockToStop(diagram: Diagram, state: WalkState, folder: string, passedDisabledLines: string[]): Stop | undefined {
    const block = diagram.blocks[state.currentBlock];
    countDecisionVisit(block, state);
    // A disabled Call is handled in walkCalls.ts, where the called diagram is read.
    const isDisabledNonCall = !block.enabled && block.className !== BlockClass.Call;
    if (isDisabledNonCall) {
        state.currentBlock = executeDisabledBlockStep(diagram, block, state, passedDisabledLines);
        return undefined;
    }
    const stop = computeStop(diagram, block, state);
    if (stop === undefined)
        state.currentBlock = executeBlockStep(diagram, block, state, folder);
    return stop;
}

export function executeWalkToStop(diagram: Diagram, state: WalkState, folder: string): Stop {
    const passedDisabledLines: string[] = [];
    let stop = executeBlockToStop(diagram, state, folder, passedDisabledLines);
    while (stop === undefined)
        stop = executeBlockToStop(diagram, state, folder, passedDisabledLines);
    if (passedDisabledLines.length > 0)
        stop.passedDisabledLines = passedDisabledLines;
    return stop;
}

// An ask decision gives the block of the choice. Any other block gives nothing.
function selectChosenBlock(diagram: Diagram, block: Block, choice: string | undefined): Block | undefined {
    if (block.notes.ask !== undefined) {
        const allowedChoices = listChoiceLabels(diagram, block).join(", ");
        if (choice === undefined)
            throw new Error(`Block ${block.id} needs a choice. allowed choices: ${allowedChoices}`);
        return selectChoiceBlock(diagram, block, choice);
    }
    if (choice !== undefined)
        throw new Error(`Block ${block.id} takes no choice`);
    return undefined;
}

function readNoFitReason(block: Block, chosenBlock: Block | undefined, reason: string | undefined): string[] {
    const isNoFitChoice = chosenBlock?.className === BlockClass.NoFitPath;
    if (isNoFitChoice && reason === undefined)
        throw new Error(`Block ${block.id} needs reason=<text> with the choice ${chosenBlock?.label}`);
    if (reason === undefined)
        return [];
    if (!isNoFitChoice)
        throw new Error(`Block ${block.id} takes a reason only with the choice None of these fit`);
    return [reason];
}

function readTextLines(key: string, value: unknown): string[] {
    if (typeof value === "string")
        return [value];
    if (!Array.isArray(value))
        throw new Error(`The value of ${key} must be a text or a list of texts`);
    for (const item of value) {
        if (typeof item !== "string")
            throw new Error(`The value of ${key} must be a text or a list of texts`);
    }
    return value;
}

function validateValueKeys(block: Block, savesNames: string[], values: Record<string, unknown>): void {
    for (const name of savesNames) {
        if (values[name] === undefined)
            throw new Error(`Block ${block.id} needs a value for ${name} in values=<JSON>`);
    }
    for (const key of Object.keys(values)) {
        if (!savesNames.includes(key))
            throw new Error(`The key ${key} is not a saves: name of ${block.id}`);
    }
}

function readAgentValues(block: Block, values: Record<string, unknown> | undefined): Record<string, string[]> {
    const savesNames = block.className === BlockClass.AgentTask ? parseNameList(block.notes.saves ?? "") : [];
    if (savesNames.length === 0 && values !== undefined)
        throw new Error(`Block ${block.id} takes no values`);
    if (savesNames.length === 0)
        return {};
    if (values === undefined)
        throw new Error(`Block ${block.id} needs values=<JSON> with: ${savesNames.join(", ")}`);
    validateValueKeys(block, savesNames, values);
    const savedLists: Record<string, string[]> = {};
    for (const name of savesNames)
        savedLists[name] = readTextLines(name, values[name]);
    return savedLists;
}

function validateFinishedBlock(diagram: Diagram, block: Block, finishedBlockId: string): void {
    const isExit = block.className === BlockClass.ExitComplete || block.className === BlockClass.ExitStopped;
    if (isExit)
        throw new Error(`The walk already ended at ${block.id}`);
    if (diagram.blocks[finishedBlockId] === undefined)
        throw new Error(`The diagram has no block named ${finishedBlockId}`);
    if (block.id !== finishedBlockId)
        throw new Error(`The current block is ${block.id}, not ${finishedBlockId}`);
}

export function executeNextStep(diagram: Diagram, state: WalkState, folder: string, finishedBlockId: string, choice?: string, agentInput: AgentInput = {}): Stop {
    const block = diagram.blocks[state.currentBlock];
    validateFinishedBlock(diagram, block, finishedBlockId);
    const chosenBlock = selectChosenBlock(diagram, block, choice);
    const noFitReason = readNoFitReason(block, chosenBlock, agentInput.reason);
    const agentLists = readAgentValues(block, agentInput.values);
    Object.assign(state.savedValues, agentLists);
    if (noFitReason.length > 0)
        state.savedValues.noFitReason = noFitReason;
    removeForgottenValues(diagram, block, state);
    state.currentBlock = readOnlyNextId(chosenBlock ?? block);
    return executeWalkToStop(diagram, state, folder);
}
