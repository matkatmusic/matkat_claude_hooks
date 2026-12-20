// Grammar rules of loops: each loop needs a loop check. Warnings: no visit check, forgotten saved value.
import { listSimpleLoops } from "./diagramGraph.ts";
import { BlockClass, isBlockOfClass, parseNameList, type RawDiagram } from "./parseDiagram.ts";
import { CheckKind, readBlockCheck, type ParsedCheck } from "./parseCheckText.ts";

export interface LoopFindings {
    problems: string[];
    warnings: string[];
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

function collectForgetWarnings(diagram: RawDiagram, loopIds: string[]): string[] {
    const warnings: string[] = [];
    for (const decisionId of loopIds) {
        const parsedCheck = readDecisionCheck(diagram, decisionId);
        if (parsedCheck?.kind !== CheckKind.SeenBefore)
            continue;
        const name = parsedCheck.savedValueName as string;
        for (const id of loopIds) {
            const forgottenNames = parseNameList(diagram.blocks[id].notes.forgets ?? "");
            if (forgottenNames.includes(name))
                warnings.push(`${id}: this block forgets ${name}, and the was seen before check of ${decisionId} in the same loop reads ${name}`);
        }
    }
    return warnings;
}

function appendNewLines(lines: string[], newLines: string[]): void {
    for (const line of newLines) {
        if (!lines.includes(line))
            lines.push(line);
    }
}

export function collectLoopFindings(diagram: RawDiagram): LoopFindings {
    const findings: LoopFindings = { problems: [], warnings: [] };
    for (const loopIds of listSimpleLoops(diagram)) {
        const loopChecks = findLoopChecks(diagram, loopIds);
        const loopText = loopIds.join(" > ");
        if (!loopChecks.hasLoopCheck)
            findings.problems.push(`${loopIds[0]}: the loop ${loopText} has no loop check`);
        // if (!loopChecks.hasVisitCheck)
        if (!loopChecks.hasVisitCheck && !loopChecks.hasSeenBeforeCheck)
            findings.warnings.push(`${loopIds[0]}: the loop ${loopText} has no visits to <decision> reach <visit limit> check that names a decision of the same loop`);
        appendNewLines(findings.warnings, collectForgetWarnings(diagram, loopIds));
    }
    return findings;
}
