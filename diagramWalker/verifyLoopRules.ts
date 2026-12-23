// Grammar rules of loops: each loop needs a loop check. Warnings: no visit check, forgotten saved value.
// import { listSimpleLoops } from "./diagramGraph.ts";
import { listIdsThatReachAnId, listSimpleLoops } from "./diagramGraph.ts";
import { listBlockIdsOfClass } from "./verifyGraphRules.ts";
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

interface LoopChecks {
    hasLoopCheck: boolean;
    hasVisitCheck: boolean;
    hasSeenBeforeCheck: boolean;
}

function readDecisionCheck(diagram: RawDiagram, id: string): ParsedCheck | undefined {
    const isDecision = isBlockOfClass(diagram.blocks[id], BlockClass.Decision);
    if (!isDecision)
        return undefined;
    return readBlockCheck(diagram.blocks[id]);
}

function findLoopChecks(diagram: RawDiagram, loopIds: string[]): LoopChecks {
    const loopChecks = { hasLoopCheck: false, hasVisitCheck: false, hasSeenBeforeCheck: false };
    for (const id of loopIds) {
        const parsedCheck = readDecisionCheck(diagram, id);
        if (parsedCheck?.kind === CheckKind.SeenBefore) {
            loopChecks.hasLoopCheck = true;
            loopChecks.hasSeenBeforeCheck = true;
        }
        const isVisitCheck = parsedCheck?.kind === CheckKind.VisitsTo;
        const namesLoopDecision = loopIds.includes(parsedCheck?.decisionName as string);
        if (isVisitCheck && namesLoopDecision) {
            loopChecks.hasLoopCheck = true;
            loopChecks.hasVisitCheck = true;
        }
    }
    return loopChecks;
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

export function collectLoopFindings(diagram: RawDiagram): LoopFindings {
    // const findings: LoopFindings = { problems: [], warnings: [] };
    const findings: LoopFindings = { problems: [], warnings: [], endlessLoops: [] };
    const exitIds = [...listBlockIdsOfClass(diagram, BlockClass.ExitComplete), ...listBlockIdsOfClass(diagram, BlockClass.ExitStopped)];
    const idsThatReachAnExit = listIdsThatReachAnId(diagram, exitIds);
    for (const loopIds of listSimpleLoops(diagram)) {
        const loopChecks = findLoopChecks(diagram, loopIds);
        const loopText = loopIds.join(" > ");
        if (!loopChecks.hasLoopCheck) {
            // findings.problems.push(`${loopIds[0]}: the loop ${loopText} has no loop check`);
            findings.problems.push({
                text: `${loopIds[0]}: the loop ${loopText} has no loop check`,
                place: { blockId: loopIds[0], part: PlacePart.Declaration, name: null },
            });
            findings.endlessLoops.push({ firstBlockId: loopIds[0], blockIds: loopIds, kind: EndlessLoopKind.NoLoopCheck });
        }
        // One block of a loop reaches an exit only when all of them do.
        if (!idsThatReachAnExit.has(loopIds[0]))
            findings.endlessLoops.push({ firstBlockId: loopIds[0], blockIds: loopIds, kind: EndlessLoopKind.NoWayOut });
        // if (!loopChecks.hasVisitCheck)
        if (!loopChecks.hasVisitCheck && !loopChecks.hasSeenBeforeCheck) {
            // findings.warnings.push(`${loopIds[0]}: the loop ${loopText} has no visits to <decision> reach <visit limit> check that names a decision of the same loop`);
            findings.warnings.push({
                text: `${loopIds[0]}: the loop ${loopText} has no visits to <decision> reach <visit limit> check that names a decision of the same loop`,
                place: { blockId: loopIds[0], part: PlacePart.Declaration, name: null },
            });
        }
        appendNewLines(findings.warnings, collectForgetWarnings(diagram, loopIds));
    }
    return findings;
}
