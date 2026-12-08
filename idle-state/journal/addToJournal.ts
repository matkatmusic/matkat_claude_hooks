import { validateAddition } from "./journalEntry.ts";
import type { Journal, JournalAddition, JournalDay, JournalEntry, JournalSession } from "./journalEntry.ts";

export function getShortId(sessionId: string): string {
    return sessionId.slice(0, 8);
}

export function findDay(journal: Journal, date: string): JournalDay | undefined {
    for (const day of journal.days) {
        if (day.date === date)
            return day;
    }
    return undefined;
}

export function findSession(day: JournalDay, sessionId: string): JournalSession | undefined {
    const wantedShortId = getShortId(sessionId);
    for (const session of day.sessions) {
        const isWanted = getShortId(session.sessionId) === wantedShortId;
        if (isWanted)
            return session;
    }
    return undefined;
}

function compareDates(first: JournalDay, second: JournalDay): number {
    return first.date.localeCompare(second.date);
}

// Sessions with the same start time sort by name, so the add order does not matter.
function compareStartTimes(first: JournalSession, second: JournalSession): number {
    const timeOrder = first.startTime.localeCompare(second.startTime);
    if (timeOrder !== 0)
        return timeOrder;
    return first.sessionName.localeCompare(second.sessionName, undefined, { numeric: true });
}

function compareEntryTimes(first: JournalEntry, second: JournalEntry): number {
    return first.time.localeCompare(second.time);
}

function addDay(journal: Journal, date: string): JournalDay {
    const day: JournalDay = { date, sessions: [] };
    journal.days.push(day);
    journal.days.sort(compareDates);
    return day;
}

function addSession(day: JournalDay, session: JournalSession): JournalSession {
    const emptySession: JournalSession = { ...session, items: [] };
    day.sessions.push(emptySession);
    day.sessions.sort(compareStartTimes);
    return emptySession;
}

function validateSameSession(stored: JournalSession, added: JournalSession): void {
    if (stored.sessionId !== added.sessionId)
        throw new Error(`sessionId ${added.sessionId} starts with the same 8 characters as ${stored.sessionId}`);
    // A renamed chat takes its new name (renameSession), so a new name is not an error.
    if (stored.startTime !== added.startTime)
        throw new Error(`startTime is ${added.startTime}, but the journal holds ${stored.startTime}`);
}

export function containsEntry(session: JournalSession, entry: JournalEntry): boolean {
    for (const stored of session.items) {
        if (stored.time === entry.time) {
            if (stored.sentence === entry.sentence)
                return true;
        }
    }
    return false;
}

function addEntry(session: JournalSession, entry: JournalEntry): void {
    const isRepeat = containsEntry(session, entry);
    if (isRepeat)
        return;
    session.items.push(entry);
    session.items.sort(compareEntryTimes);
}

function renameDaySessions(day: JournalDay, added: JournalSession): boolean {
    let isRenamed = false;
    for (const session of day.sessions) {
        if (session.sessionId === added.sessionId) {
            if (session.sessionName !== added.sessionName) {
                session.sessionName = added.sessionName;
                isRenamed = true;
            }
        }
    }
    day.sessions.sort(compareStartTimes);
    return isRenamed;
}

// Returns true when a stored name changes.
export function renameSession(journal: Journal, added: JournalSession): boolean {
    let isRenamed = false;
    for (const day of journal.days) {
        const isDayRenamed = renameDaySessions(day, added);
        if (isDayRenamed)
            isRenamed = true;
    }
    return isRenamed;
}

export function addToJournal(journal: Journal, addition: JournalAddition): void {
    validateAddition(addition);
    renameSession(journal, addition.session);
    const day = findDay(journal, addition.date) ?? addDay(journal, addition.date);
    const session = findSession(day, addition.session.sessionId) ?? addSession(day, addition.session);
    validateSameSession(session, addition.session);
    for (const entry of addition.session.items)
        addEntry(session, entry);
}
