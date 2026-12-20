// Reads the text of a check: line into one of the four forms of the grammar.
import type { RawBlock } from "./parseDiagram.ts";

export function getLastCallCheckText(): string {
    return "last 'call:' exited through its Exit-complete block";
}

export enum CheckKind {
    IsEmpty = "is-empty",
    SeenBefore = "seen-before",
    VisitsTo = "visits-to",
    LastCallComplete = "last-call-complete",
}

export interface ParsedCheck {
    kind: CheckKind;
    savedValueName?: string;
    decisionName?: string;
    visitLimitText?: string;
}

export function readBlockCheck(block: RawBlock): ParsedCheck | undefined {
    if (block.notes.check === undefined)
        return undefined;
    return parseCheckText(block.notes.check.trim());
}

export function parseCheckText(text: string): ParsedCheck | undefined {
    const emptyMatch = text.match(/^(\w+) is empty$/);
    if (emptyMatch !== null)
        return { kind: CheckKind.IsEmpty, savedValueName: emptyMatch[1] };
    const seenMatch = text.match(/^(\w+) was seen before$/);
    if (seenMatch !== null)
        return { kind: CheckKind.SeenBefore, savedValueName: seenMatch[1] };
    const visitsMatch = text.match(/^visits to (\w+) reach (\S+)$/);
    if (visitsMatch !== null)
        return { kind: CheckKind.VisitsTo, decisionName: visitsMatch[1], visitLimitText: visitsMatch[2] };
    if (text === getLastCallCheckText())
        return { kind: CheckKind.LastCallComplete };
    return undefined;
}
