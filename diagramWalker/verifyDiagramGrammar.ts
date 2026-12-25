// Runs the grammar rules on a diagram file and each diagram it calls. No checkDiagram.ts.
import { existsSync, readFileSync } from "node:fs";
// import { homedir } from "node:os";
// import { dirname, join, resolve } from "node:path";
import { dirname, resolve } from "node:path";
import { getNotePath } from "./notePath.ts";
import { collectPromptProblems } from "./verifyPromptRules.ts";
import { PlacePart, type PlacedLine, type ProblemPlace } from "./diagramPlaces.ts";
import { BlockClass, Keyword, parseDiagramLoosely, listNeedsNames, parseNameList, type RawBlock, type RawDiagram } from "./parseDiagram.ts";
import { collectBlockProblems } from "./verifyBlockRules.ts";
import { collectCallProblems, type CalleeInfo } from "./verifyCallRules.ts";
import { collectDecisionProblems } from "./verifyDecisionRules.ts";
import { collectDisabledProblems } from "./verifyDisabledRules.ts";
import { collectGraphProblems, findSingleEnterId, listBlockIdsOfClass } from "./verifyGraphRules.ts";
// import { collectLoopFindings } from "./verifyLoopRules.ts";
import { collectLoopFindings, type EndlessLoop } from "./verifyLoopRules.ts";
import { collectRunLineProblems } from "./verifyRunLineRules.ts";
import { collectValueProblems } from "./verifyValueRules.ts";
import { computeKnownValues } from "./valueFlow.ts";

// export interface VerifyResult {
//     problems: string[];
//     warnings: string[];
// }
// problemPlaces and warningPlaces have the same length and order as problems and warnings.
export interface VerifyResult {
    problems: string[];
    warnings: string[];
    problemPlaces: (ProblemPlace | null)[];
    warningPlaces: (ProblemPlace | null)[];
    // Only the loops of the checked file, not of called files.
    endlessLoops: EndlessLoop[];
}

// The inherited lines come from called files, and each already starts with the path of its file.
interface VerifiedFile {
    ownProblems: PlacedLine[];
    ownWarnings: PlacedLine[];
    inheritedProblems: PlacedLine[];
    inheritedWarnings: PlacedLine[];
    calleeInfo: CalleeInfo;
    ownEndlessLoops: EndlessLoop[];
}

// function appendNewLines(lines: string[], newLines: string[]): void {
//     for (const line of newLines) {
//         if (!lines.includes(line))
//             lines.push(line);
//     }
// }
function appendNewLines(lines: PlacedLine[], newLines: PlacedLine[]): void {
    for (const newLine of newLines) {
        let hasText = false;
        for (const line of lines) {
            if (line.text === newLine.text)
                hasText = true;
        }
        if (!hasText)
            lines.push(newLine);
    }
}

function readCalleeInfo(diagram: RawDiagram): CalleeInfo {
    const enterId = findSingleEnterId(diagram);
    const exitIds = listBlockIdsOfClass(diagram, BlockClass.ExitComplete);
    const needNames = enterId === undefined ? [] : listNeedsNames(diagram.blocks[enterId].notes.needs ?? "");
    const returnNames = exitIds.length === 0 ? [] : parseNameList(diagram.blocks[exitIds[0]].notes.returns ?? "");
    return { needNames, returnNames };
}

// function addCalleeLines(verified: VerifiedFile, calleePath: string, calleeVerified: VerifiedFile): void {
//     for (const line of calleeVerified.ownProblems)
//         appendNewLines(verified.inheritedProblems, [`${calleePath}: ${line}`]);
//     for (const line of calleeVerified.ownWarnings)
//         appendNewLines(verified.inheritedWarnings, [`${calleePath}: ${line}`]);
//     appendNewLines(verified.inheritedProblems, calleeVerified.inheritedProblems);
//     appendNewLines(verified.inheritedWarnings, calleeVerified.inheritedWarnings);
// }
// A line of a called file gets the place of the Call block of this file.
function addCalleeLines(verified: VerifiedFile, callId: string, calleePath: string, calleeVerified: VerifiedFile): void {
    for (const line of calleeVerified.ownProblems)
        appendNewLines(verified.inheritedProblems, [{ text: `${calleePath}: ${line.text}`, place: { blockId: callId, part: PlacePart.NoteKeyword, name: Keyword.Call } }]);
    for (const line of calleeVerified.ownWarnings)
        appendNewLines(verified.inheritedWarnings, [{ text: `${calleePath}: ${line.text}`, place: { blockId: callId, part: PlacePart.NoteKeyword, name: Keyword.Call } }]);
    for (const line of calleeVerified.inheritedProblems)
        appendNewLines(verified.inheritedProblems, [{ text: line.text, place: { blockId: callId, part: PlacePart.NoteKeyword, name: Keyword.Call } }]);
    for (const line of calleeVerified.inheritedWarnings)
        appendNewLines(verified.inheritedWarnings, [{ text: line.text, place: { blockId: callId, part: PlacePart.NoteKeyword, name: Keyword.Call } }]);
}

function readCallText(callBlock: RawBlock): string {
    return (callBlock.notes.call ?? "").split("\n")[0].trim();
}

// The last path of the chain is the file that holds the Call block.
function validateCallBlock(callId: string, callText: string, chainPaths: string[], cache: Map<string, VerifiedFile>, verified: VerifiedFile): CalleeInfo | undefined {
    // const calleePath = resolve(dirname(chainPaths[chainPaths.length - 1]), callText);
    // const calleePath = resolve(dirname(chainPaths[chainPaths.length - 1]), callText.startsWith("~/") ? join(homedir(), callText.slice(2)) : callText);
    const calleePath = getNotePath(dirname(chainPaths[chainPaths.length - 1]), callText);
    if (chainPaths.includes(calleePath)) {
        verified.ownProblems.push({ text: `${callId}: the call: file ${callText} calls this diagram again, directly or through other diagrams`, place: { blockId: callId, part: PlacePart.NoteKeyword, name: Keyword.Call } });
        return undefined;
    }
    if (!existsSync(calleePath)) {
        verified.ownProblems.push({ text: `${callId}: the call: file ${callText} does not exist`, place: { blockId: callId, part: PlacePart.NoteKeyword, name: Keyword.Call } });
        return undefined;
    }
    const calleeVerified = validateFile(calleePath, chainPaths, cache);
    addCalleeLines(verified, callId, calleePath, calleeVerified);
    return calleeVerified.calleeInfo;
}

function validateCalledFiles(diagram: RawDiagram, chainPaths: string[], cache: Map<string, VerifiedFile>, verified: VerifiedFile): Record<string, CalleeInfo> {
    const calleeInfoByCallId: Record<string, CalleeInfo> = {};
    for (const callId of listBlockIdsOfClass(diagram, BlockClass.Call)) {
        const callText = readCallText(diagram.blocks[callId]);
        const calleeInfo = callText === "" ? undefined : validateCallBlock(callId, callText, chainPaths, cache, verified);
        if (calleeInfo !== undefined)
            calleeInfoByCallId[callId] = calleeInfo;
    }
    return calleeInfoByCallId;
}

function collectReturnedNames(calleeInfoByCallId: Record<string, CalleeInfo>): Record<string, string[]> {
    const returnedByCallId: Record<string, string[]> = {};
    for (const [callId, calleeInfo] of Object.entries(calleeInfoByCallId))
        returnedByCallId[callId] = calleeInfo.returnNames;
    return returnedByCallId;
}

function createVerifiedFile(diagram: RawDiagram, diagramFolder: string): VerifiedFile {
    const loopFindings = collectLoopFindings(diagram);
    const ownProblems = [...collectBlockProblems(diagram), ...collectRunLineProblems(diagram, diagramFolder), ...collectPromptProblems(diagram, diagramFolder),...collectDecisionProblems(diagram), ...collectDisabledProblems(diagram), ...collectGraphProblems(diagram), ...loopFindings.problems];
    // return { ownProblems, ownWarnings: loopFindings.warnings, inheritedProblems: [], inheritedWarnings: [], calleeInfo: readCalleeInfo(diagram) };
    return { ownProblems, ownWarnings: loopFindings.warnings, inheritedProblems: [], inheritedWarnings: [], calleeInfo: readCalleeInfo(diagram), ownEndlessLoops: loopFindings.endlessLoops };
}

function collectFlowProblems(diagram: RawDiagram, enterId: string, calleeInfoByCallId: Record<string, CalleeInfo>, diagramFolder: string): PlacedLine[] {
    const knownValues = computeKnownValues(diagram, enterId, collectReturnedNames(calleeInfoByCallId));
    return [...collectValueProblems(diagram, knownValues, diagramFolder), ...collectCallProblems(diagram, knownValues, calleeInfoByCallId)];
}

function validateFile(filePath: string, callStack: string[], cache: Map<string, VerifiedFile>): VerifiedFile {
    const cached = cache.get(filePath);
    if (cached !== undefined)
        return cached;
    const diagram = parseDiagramLoosely(readFileSync(filePath, "utf8"));
    const verified = createVerifiedFile(diagram, dirname(filePath));
    const calleeInfoByCallId = validateCalledFiles(diagram, [...callStack, filePath], cache, verified);
    const enterId = findSingleEnterId(diagram);
    if (enterId !== undefined)
        verified.ownProblems.push(...collectFlowProblems(diagram, enterId, calleeInfoByCallId, dirname(filePath)));
    cache.set(filePath, verified);
    return verified;
}

export function validateDiagramGrammar(filePath: string): VerifyResult {
    const verified = validateFile(resolve(filePath), [], new Map());
    // return {
    //     problems: [...verified.ownProblems, ...verified.inheritedProblems],
    //     warnings: [...verified.ownWarnings, ...verified.inheritedWarnings],
    // };
    // const result: VerifyResult = { problems: [], warnings: [], problemPlaces: [], warningPlaces: [] };
    const result: VerifyResult = { problems: [], warnings: [], problemPlaces: [], warningPlaces: [], endlessLoops: verified.ownEndlessLoops };
    for (const line of [...verified.ownProblems, ...verified.inheritedProblems]) {
        result.problems.push(line.text);
        result.problemPlaces.push(line.place);
    }
    for (const line of [...verified.ownWarnings, ...verified.inheritedWarnings]) {
        result.warnings.push(line.text);
        result.warningPlaces.push(line.place);
    }
    return result;
}
