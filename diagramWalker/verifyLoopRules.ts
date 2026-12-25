// Grammar rules of loops: each loop needs a loop check. Warnings: no visit check, forgotten saved value.
// import { listSimpleLoops } from "./diagramGraph.ts";
import { findWayIds, listClosingArrows, listIdsThatReachAnId, listLoopIds, type Arrow } from "./diagramGraph.ts";
import { findSingleEnterId, listBlockIdsOfClass } from "./verifyGraphRules.ts";
import { BlockClass, isBlockOfClass, Keyword, parseNameList, type RawDiagram } from "./parseDiagram.ts";
import { CheckKind, readBlockCheck, type ParsedCheck } from "./parseCheckText.ts";
import { PlacePart, type PlacedLine } from "./diagramPlaces.ts";

export interface LoopFindings {
    // problems: string[];
    // warnings: string[];
    problems: PlacedLine[];
    warnings: PlacedLine[];
    endlessLoops: EndlessLoop[];
}

export enum EndlessLoopKind {
    NoLoopCheck = "noLoopCheck",
    NoWayOut = "noWayOut",
}

export interface EndlessLoop {
    firstBlockId: string;
    blockIds: string[];
    kind: EndlessLoopKind;
}

// A visits to check that counts another decision: it ends a way around only when the way holds both.
interface VisitPair {
    decisionId: string;
    countedId: string;
}

function readDecisionCheck(diagram: RawDiagram, id: string): ParsedCheck | undefined {
    const isDecision = isBlockOfClass(diagram.blocks[id], BlockClass.Decision);
    if (!isDecision)
        return undefined;
    return readBlockCheck(diagram.blocks[id]);
}

// Each pair in a found way splits the search: one time without the decision, one time without the counted block.
function containsUncheckedWay(diagram: RawDiagram, arrow: Arrow, removedIds: Set<string>, pairs: VisitPair[]): boolean {
    const wayIds = findWayIds(diagram, arrow.toId, arrow.fromId, removedIds);
    if (wayIds === undefined)
        return false;
    for (const pair of pairs) {
        const holdsDecision = wayIds.includes(pair.decisionId);
        if (holdsDecision && wayIds.includes(pair.countedId)) {
            const isFoundWithoutDecision = containsUncheckedWay(diagram, arrow, new Set([...removedIds, pair.decisionId]), pairs);
            if (isFoundWithoutDecision)
                return true;
            return containsUncheckedWay(diagram, arrow, new Set([...removedIds, pair.countedId]), pairs);
        }
    }
    return true;
}

// Fills checkIds with the decisions that end a way alone, and pairs with the other visits to checks.
function collectLoopChecks(diagram: RawDiagram, loopIds: string[], checkIds: Set<string>, pairs: VisitPair[]): void {
    for (const id of loopIds) {
        const parsedCheck = readDecisionCheck(diagram, id);
        if (parsedCheck?.kind === CheckKind.SeenBefore)
            checkIds.add(id);
        if (parsedCheck?.kind !== CheckKind.VisitsTo)
            continue;
        const countedId = parsedCheck.decisionName as string;
        if (countedId === id)
            checkIds.add(id);
        else if (loopIds.includes(countedId))
            pairs.push({ decisionId: id, countedId });
    }
}

function containsWayWithNoLoopCheck(diagram: RawDiagram, arrow: Arrow, loopIds: string[]): boolean {
    const checkIds = new Set<string>();
    const pairs: VisitPair[] = [];
    collectLoopChecks(diagram, loopIds, checkIds, pairs);
    return containsUncheckedWay(diagram, arrow, checkIds, pairs);
}

// The blocks of the loop that forget the value that the was seen before check of decisionId reads.
function collectForgottenValueWarnings(diagram: RawDiagram, loopIds: string[], decisionId: string, name: string, warnings: PlacedLine[]): void {
    for (const id of loopIds) {
        const forgottenNames = parseNameList(diagram.blocks[id].notes.forgets ?? "");
        if (forgottenNames.includes(name)) {
            // warnings.push(`${id}: this block forgets ${name}, and the was seen before check of ${decisionId} in the same loop reads ${name}`);
            warnings.push({
                text: `${id}: this block forgets ${name}, and the was seen before check of ${decisionId} in the same loop reads ${name}`,
                place: { blockId: id, part: PlacePart.NoteKeyword, name: Keyword.Forgets },
            });
        }
    }
}

// function collectForgetWarnings(diagram: RawDiagram, loopIds: string[]): string[] {
//     const warnings: string[] = [];
function collectForgetWarnings(diagram: RawDiagram, loopIds: string[]): PlacedLine[] {
    const warnings: PlacedLine[] = [];
    for (const decisionId of loopIds) {
        const parsedCheck = readDecisionCheck(diagram, decisionId);
        if (parsedCheck?.kind !== CheckKind.SeenBefore)
            continue;
        const name = parsedCheck.savedValueName as string;
        collectForgottenValueWarnings(diagram, loopIds, decisionId, name, warnings);
    }
    return warnings;
}

// function appendNewLines(lines: string[], newLines: string[]): void {
//     for (const line of newLines) {
//         if (!lines.includes(line))
//             lines.push(line);
//     }
// }
function appendNewLines(lines: PlacedLine[], newLines: PlacedLine[]): void {
    for (const newLine of newLines) {
        let isAlreadyListed = false;
        for (const line of lines) {
            if (line.text === newLine.text)
                isAlreadyListed = true;
        }
        if (!isAlreadyListed)
            lines.push(newLine);
    }
}

function addNoLoopCheckFindings(findings: LoopFindings, arrow: Arrow, loopIds: string[]): void {
    const arrowText = `${arrow.toId}: the arrow ${arrow.fromId} --> ${arrow.toId} closes a loop that`;
    const blocksText = `Blocks of the loop: ${loopIds.join(", ")}`;
    findings.problems.push({
        text: `${arrowText} has no loop check. ${blocksText}`,
        place: { blockId: arrow.toId, part: PlacePart.Declaration, name: null },
    });
    findings.warnings.push({
        text: `${arrowText} has no visits to <decision> reach <visit limit> check that names a decision of the same loop. ${blocksText}`,
        place: { blockId: arrow.toId, part: PlacePart.Declaration, name: null },
    });
    findings.endlessLoops.push({ firstBlockId: arrow.toId, blockIds: loopIds, kind: EndlessLoopKind.NoLoopCheck });
}

function addArrowFindings(diagram: RawDiagram, findings: LoopFindings, arrow: Arrow, idsThatReachAnExit: Set<string>): void {
    const loopIds = listLoopIds(diagram, arrow);
    const isUnchecked = containsWayWithNoLoopCheck(diagram, arrow, loopIds);
    if (isUnchecked)
        addNoLoopCheckFindings(findings, arrow, loopIds);
    // One block of a loop reaches an exit only when all of them do.
    if (!idsThatReachAnExit.has(arrow.toId))
        findings.endlessLoops.push({ firstBlockId: arrow.toId, blockIds: loopIds, kind: EndlessLoopKind.NoWayOut });
    appendNewLines(findings.warnings, collectForgetWarnings(diagram, loopIds));
}

export function collectLoopFindings(diagram: RawDiagram): LoopFindings {
    // const findings: LoopFindings = { problems: [], warnings: [] };
    const findings: LoopFindings = { problems: [], warnings: [], endlessLoops: [] };
    const exitIds = [...listBlockIdsOfClass(diagram, BlockClass.ExitComplete), ...listBlockIdsOfClass(diagram, BlockClass.ExitStopped)];
    const idsThatReachAnExit = listIdsThatReachAnId(diagram, exitIds);
    const enterId = findSingleEnterId(diagram);
    for (const arrow of listClosingArrows(diagram, enterId === undefined ? [] : [enterId]))
        addArrowFindings(diagram, findings, arrow, idsThatReachAnExit);
    return findings;
}
