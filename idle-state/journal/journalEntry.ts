export enum EntryKind {
    Work = "work",
    Distraction = "distraction",
    Blocked = "blocked",
    Dropped = "dropped",
    Finished = "finished",
}

export interface JournalEntry {
    time: string;
    sentence: string;
    kind: EntryKind;
    kindUncertain?: boolean;
    proof: string;
    notVerified?: string;
}

export interface JournalSession {
    sessionId: string;
    sessionName: string;
    startTime: string;
    items: JournalEntry[];
}

export interface JournalDay {
    date: string;
    sessions: JournalSession[];
}

// Points from a full week file to the next one.
export interface JournalNotice {
    date: string;
    diagramPath: string;
}

export interface Journal {
    days: JournalDay[];
    notice?: JournalNotice;
}

export interface JournalAddition {
    date: string;
    session: JournalSession;
}

function validateText(value: unknown, fieldName: string): void {
    if (typeof value !== "string")
        throw new Error(`${fieldName} must be text`);
    const trimmed = value.trim();
    if (trimmed === "")
        throw new Error(`${fieldName} must not be empty`);
}

function validatePattern(value: string, pattern: RegExp, fieldName: string): void {
    validateText(value, fieldName);
    const isMatch = pattern.test(value);
    if (!isMatch)
        throw new Error(`${fieldName} has a wrong format: ${value}`);
}

function getTimePattern(): RegExp {
    return /^([01]\d|2[0-3]):[0-5]\d$/;
}

function validateEntry(entry: JournalEntry): void {
    validatePattern(entry.time, getTimePattern(), "time");
    validateText(entry.sentence, "sentence");
    // a marked entry failed the proof check, so its proof may be empty or missing
    if (entry.notVerified === undefined)
        validateText(entry.proof, "proof");
    else
        validateText(entry.notVerified, "notVerified");
    const kinds: string[] = Object.values(EntryKind);
    const isKnownKind = kinds.includes(entry.kind);
    if (!isKnownKind)
        throw new Error(`kind must be one of ${kinds.join(", ")}: ${entry.kind}`);
}

function validateSession(session: JournalSession): void {
    const sessionIdPattern = /^[0-9a-f]{8}/;
    validatePattern(session.sessionId, sessionIdPattern, "sessionId");
    validateText(session.sessionName, "sessionName");
    validatePattern(session.startTime, getTimePattern(), "startTime");
    const isList = Array.isArray(session.items);
    if (!isList)
        throw new Error("items must be a list");
    if (session.items.length === 0)
        throw new Error("items must hold at least one entry");
    for (const entry of session.items)
        validateEntry(entry);
}

export function validateAddition(addition: JournalAddition): void {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    validatePattern(addition.date, datePattern, "date");
    validateSession(addition.session);
}
