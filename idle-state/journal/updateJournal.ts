// Adds one session's entries to the week journal of a project, then draws the changed diagrams again.
// Use: bun updateJournal.ts <full path of the project root> <input.json>
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";

// The Mermaid Editor stops at 1500 arrows. The gap leaves room for one more addition.
function getArrowLimit(): number {
    return 1350;
}

function getLockWaitMilliseconds(): number {
    return 30000;
}

// function getLockRetryMilliseconds(): number {
//     return 50;
// }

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

interface WeekFile {
    number: number;
    journal: Journal;
    isChanged: boolean;
}

export interface JournalAddition {
    date: string;
    session: JournalSession;
}

enum BoxClass {
    DateDark = "dateDark",
    DateLight = "dateLight",
    SessionDark = "sessionDark",
    SessionLight = "sessionLight",
    NextDay = "nextDay",
    NextSession = "nextSession",
    YesPath = "Yes-path",
    NoPath = "No-path",
}

interface Diagram {
    boxLines: string[];
    arrowLines: string[];
    boxIdsByClass: Map<string, string[]>;
}

interface Question {
    id: string;
    label: string;
    questionClass: BoxClass;
    yesLabel: string;
    yesClass: BoxClass;
}

function getHeaderLines(): string[] {
    return [
        "flowchart TD",
        "  %% Intent: the project journal, drawn for the phone view of the Mermaid Editor.",
        "  %% updateJournal.ts draws this file from the journal data file. The next draw removes hand changes.",
        "",
    ];
}

function getEntryClassLines(): string[] {
    return [
        "  classDef work fill:#cfe2ff,stroke:#084298,color:#000000",
        "  classDef distraction fill:#ffe0b2,stroke:#b45309,color:#000000",
        "  classDef blocked fill:#fca5a5,stroke:#b91c1c,color:#000000",
        "  classDef dropped fill:#d9d9d9,stroke:#555555,color:#000000,stroke-dasharray:5 5",
        "  classDef finished fill:#c7e9c0,stroke:#1b5e20,color:#000000",
    ];
}

function getQuestionClassLines(): string[] {
    return [
        "  classDef dateDark fill:#5b2a86,stroke:#2e1047,color:#ffffff",
        "  classDef dateLight fill:#d9c2f0,stroke:#5b2a86,color:#000000",
        "  classDef sessionDark fill:#0f766e,stroke:#042f2e,color:#ffffff",
        "  classDef sessionLight fill:#99f6e4,stroke:#0f766e,color:#000000",
        "  classDef nextDay fill:#d9c2f0,stroke:#5b2a86,color:#000000,stroke-dasharray:5 5",
        "  classDef nextSession fill:#99f6e4,stroke:#0f766e,color:#000000,stroke-dasharray:5 5",
        "  classDef Yes-path fill:#00ff00,stroke:#000000",
        "  classDef No-path fill:#ff0000,stroke:#000000",
    ];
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

function validateAddition(addition: JournalAddition): void {
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    validatePattern(addition.date, datePattern, "date");
    validateSession(addition.session);
}

function getShortId(sessionId: string): string {
    return sessionId.slice(0, 8);
}

function findDay(journal: Journal, date: string): JournalDay | undefined {
    for (const day of journal.days) {
        if (day.date === date)
            return day;
    }
    return undefined;
}

function findSession(day: JournalDay, sessionId: string): JournalSession | undefined {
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
    // if (stored.sessionName !== added.sessionName)
    //     throw new Error(`sessionName is "${added.sessionName}", but the journal holds "${stored.sessionName}"`);
    if (stored.startTime !== added.startTime)
        throw new Error(`startTime is ${added.startTime}, but the journal holds ${stored.startTime}`);
}

function containsEntry(session: JournalSession, entry: JournalEntry): boolean {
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
function renameSession(journal: Journal, added: JournalSession): boolean {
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

function encodeLabel(text: string): string {
    const withQuotes = text.replaceAll('"', "#quot;");
    const withBackticks = withQuotes.replaceAll("`", "#96;");
    const withLessThan = withBackticks.replaceAll("<", "#lt;");
    const withGreaterThan = withLessThan.replaceAll(">", "#gt;");
    return withGreaterThan.replaceAll(/\r?\n/g, " ");
}

function formatCount(count: number, singular: string, plural: string): string {
    if (count === 1)
        return `1 ${singular}`;
    return `${count} ${plural}`;
}

function getDateQuestionId(date: string): string {
    return `Q_${date.replaceAll("-", "_")}`;
}

function getSessionQuestionId(date: string, session: JournalSession): string {
    return `${getDateQuestionId(date)}_${getShortId(session.sessionId)}`;
}

function getChoiceId(questionId: string, answer: "Y" | "N"): string {
    return `Q_CHOICE_${questionId.slice(2)}_${answer}`;
}

function addClass(diagram: Diagram, boxId: string, className: string): void {
    const boxIds = diagram.boxIdsByClass.get(className) ?? [];
    boxIds.push(boxId);
    diagram.boxIdsByClass.set(className, boxIds);
}

function addArrow(diagram: Diagram, fromId: string, toId: string): void {
    diagram.arrowLines.push(`  ${fromId} --> ${toId}`);
}

// yesLabel is already encoded, because the date "Yes" box holds <br/> line breaks.
function addQuestion(diagram: Diagram, question: Question): void {
    const yesId = getChoiceId(question.id, "Y");
    const noId = getChoiceId(question.id, "N");
    diagram.boxLines.push("");
    diagram.boxLines.push(`  ${question.id}{{"${encodeLabel(question.label)}"}}`);
    diagram.boxLines.push(`  ${yesId}["${question.yesLabel}"]`);
    diagram.boxLines.push(`  ${noId}["No"]`);
    addArrow(diagram, question.id, yesId);
    addArrow(diagram, question.id, noId);
    addClass(diagram, question.id, question.questionClass);
    addClass(diagram, yesId, question.yesClass);
    addClass(diagram, noId, BoxClass.NoPath);
}

function addEntryBox(diagram: Diagram, date: string, entryId: string, entry: JournalEntry): void {
    let note = `date: ${date}`;
    if (entry.proof)
        note += `<br/>proof: ${entry.proof}`;
    if (entry.kindUncertain)
        note += "<br/>(kind uncertain)";
    let labelText = `${entry.time} ${entry.sentence}`;
    if (entry.notVerified !== undefined) {
        note += `<br/>not verified: ${entry.notVerified}`;
        labelText = `NOT VERIFIED ${labelText}`;
    }
    const props = { blockId: entryId, note, alignment: "center", justification: "left" };
    const label = encodeLabel(labelText);
    diagram.boxLines.push(`    %% ==props==: ${JSON.stringify(props)}`);
    diagram.boxLines.push(`    ${entryId}["${label}"]`);
    addClass(diagram, entryId, entry.kind);
    // a style line, not a second class: the Mermaid Editor allows one color name for each box
    if (entry.notVerified !== undefined)
        diagram.boxLines.push(`    style ${entryId} stroke:#ff0000,stroke-width:6px`);
}

// Returns the id of the last entry box.
function addEntryBoxes(diagram: Diagram, date: string, session: JournalSession): string {
    const questionId = getSessionQuestionId(date, session);
    const frameId = `B_${questionId.slice(2)}`;
    const title = encodeLabel(`${session.startTime} ${session.sessionName}`);
    diagram.boxLines.push(`  subgraph ${frameId}["${title}"]`);
    let previousId = getChoiceId(questionId, "Y");
    for (const [index, entry] of session.items.entries()) {
        const entryId = `${frameId}_${index + 1}`;
        addEntryBox(diagram, date, entryId, entry);
        addArrow(diagram, previousId, entryId);
        previousId = entryId;
    }
    diagram.boxLines.push("  end");
    return previousId;
}

function addNextSessionQuestion(diagram: Diagram, date: string, session: JournalSession, lastEntryId: string, nextSession: JournalSession): void {
    const sessionQuestionId = getSessionQuestionId(date, session);
    const nextSessionQuestionId = getSessionQuestionId(date, nextSession);
    const questionId = `${sessionQuestionId}_NEXT`;
    addQuestion(diagram, { id: questionId, label: "Go to next session?", questionClass: BoxClass.NextSession, yesLabel: "Yes", yesClass: BoxClass.YesPath });
    addArrow(diagram, lastEntryId, questionId);
    addArrow(diagram, getChoiceId(questionId, "Y"), nextSessionQuestionId);
    addArrow(diagram, getChoiceId(sessionQuestionId, "N"), nextSessionQuestionId);
}

function addNextDayQuestion(diagram: Diagram, date: string, session: JournalSession, lastEntryId: string, nextDay: JournalDay): void {
    const dateQuestionId = getDateQuestionId(date);
    const questionId = `${dateQuestionId}_NEXT_DAY`;
    addQuestion(diagram, { id: questionId, label: "go to next day?", questionClass: BoxClass.NextDay, yesLabel: `Yes: ${nextDay.date}`, yesClass: BoxClass.DateDark });
    addArrow(diagram, lastEntryId, questionId);
    addArrow(diagram, getChoiceId(questionId, "Y"), getDateQuestionId(nextDay.date));
    addArrow(diagram, getChoiceId(getSessionQuestionId(date, session), "N"), questionId);
}

function addDateQuestion(diagram: Diagram, day: JournalDay, nextDay: JournalDay | undefined): void {
    const dateQuestionId = getDateQuestionId(day.date);
    const yesLines = [`Yes: ${formatCount(day.sessions.length, "session", "sessions")}`];
    for (const session of day.sessions)
        yesLines.push(encodeLabel(`"${session.sessionName}"`));
    addQuestion(diagram, { id: dateQuestionId, label: `${day.date}: View?`, questionClass: BoxClass.DateDark, yesLabel: yesLines.join("<br/>"), yesClass: BoxClass.DateLight });
    addArrow(diagram, getChoiceId(dateQuestionId, "Y"), getSessionQuestionId(day.date, day.sessions[0]));
    if (nextDay)
        addArrow(diagram, getChoiceId(dateQuestionId, "N"), getDateQuestionId(nextDay.date));
}

function addSessionBoxes(diagram: Diagram, date: string, session: JournalSession): string {
    const questionId = getSessionQuestionId(date, session);
    const label = `${session.startTime} "${session.sessionName}": View?`;
    const yesLabel = `Yes: ${formatCount(session.items.length, "entry", "entries")}`;
    addQuestion(diagram, { id: questionId, label, questionClass: BoxClass.SessionDark, yesLabel, yesClass: BoxClass.SessionLight });
    return addEntryBoxes(diagram, date, session);
}

function addDayBoxes(diagram: Diagram, day: JournalDay, nextDay: JournalDay | undefined): void {
    addDateQuestion(diagram, day, nextDay);
    for (const [index, session] of day.sessions.entries()) {
        const lastEntryId = addSessionBoxes(diagram, day.date, session);
        const nextSession = day.sessions[index + 1];
        if (nextSession)
            addNextSessionQuestion(diagram, day.date, session, lastEntryId, nextSession);
        else {
            if (nextDay)
                addNextDayQuestion(diagram, day.date, session, lastEntryId, nextDay);
        }
    }
}

function getLastDay(journal: Journal): JournalDay {
    return journal.days[journal.days.length - 1];
}

// The last entry box and both last "No" boxes lead to the notice.
function addNoticeBox(diagram: Diagram, lastDay: JournalDay, notice: JournalNotice): void {
    const lastSession = lastDay.sessions[lastDay.sessions.length - 1];
    const sessionQuestionId = getSessionQuestionId(lastDay.date, lastSession);
    const label = encodeLabel(`view ${notice.diagramPath} for journal starting on ${notice.date}`);
    diagram.boxLines.push("");
    diagram.boxLines.push(`  B_NOTICE["${label}"]`);
    addArrow(diagram, `B_${sessionQuestionId.slice(2)}_${lastSession.items.length}`, "B_NOTICE");
    addArrow(diagram, getChoiceId(sessionQuestionId, "N"), "B_NOTICE");
    addArrow(diagram, getChoiceId(getDateQuestionId(lastDay.date), "N"), "B_NOTICE");
    addClass(diagram, "B_NOTICE", BoxClass.NextDay);
}

export function renderJournal(journal: Journal): string {
    const diagram: Diagram = { boxLines: [], arrowLines: [], boxIdsByClass: new Map() };
    for (const [index, day] of journal.days.entries())
        addDayBoxes(diagram, day, journal.days[index + 1]);
    if (journal.notice)
        addNoticeBox(diagram, getLastDay(journal), journal.notice);
    const classLines: string[] = [];
    for (const [className, boxIds] of diagram.boxIdsByClass)
        classLines.push(`  class ${boxIds.join(",")} ${className}`);
    const classDefinitionLines = [...getEntryClassLines(), ...getQuestionClassLines()];
    const lines = [...getHeaderLines(), ...diagram.boxLines, "", ...diagram.arrowLines, "", ...classDefinitionLines, "", ...classLines, ""];
    return lines.join("\n");
}

// function readJournal(journalFile: string): Journal {
//     const isNewJournal = !existsSync(journalFile);
//     if (isNewJournal)
//         return { days: [] };
//     return JSON.parse(readFileSync(journalFile, "utf8"));
// }

// export function updateJournalFiles(journalFile: string, diagramFile: string, inputFile: string): void {
//     const journal = readJournal(journalFile);
//     const addition: JournalAddition = JSON.parse(readFileSync(inputFile, "utf8"));
//     addToJournal(journal, addition);
//     const diagram = renderJournal(journal);
//     writeFileSync(journalFile, `${JSON.stringify(journal, null, 4)}\n`);
//     writeFileSync(diagramFile, diagram);
// }

export function getWeekStart(date: string): string {
    const day = new Date(`${date}T00:00:00Z`);
    const daysAfterMonday = (day.getUTCDay() + 6) % 7;
    day.setUTCDate(day.getUTCDate() - daysAfterMonday);
    return day.toISOString().slice(0, 10);
}

function getWeekFileName(week: string, number: number, extension: "json" | "mmd"): string {
    return `journal-${week}-${number}.${extension}`;
}

function compareFileNumbers(first: WeekFile, second: WeekFile): number {
    return first.number - second.number;
}

function readWeekFiles(folder: string, week: string): WeekFile[] {
    const namePattern = new RegExp(`^journal-${week}-(\\d+)\\.json$`);
    const files: WeekFile[] = [];
    for (const name of readdirSync(folder)) {
        const match = namePattern.exec(name);
        if (match) {
            const journal: Journal = JSON.parse(readFileSync(join(folder, name), "utf8"));
            files.push({ number: Number(match[1]), journal, isChanged: false });
        }
    }
    files.sort(compareFileNumbers);
    return files;
}

function createWeekFile(files: WeekFile[]): WeekFile {
    const newestNumber = files[files.length - 1]?.number ?? 0;
    const file: WeekFile = { number: newestNumber + 1, journal: { days: [] }, isChanged: true };
    files.push(file);
    return file;
}

function containsStoredEntry(files: WeekFile[], addition: JournalAddition, entry: JournalEntry): boolean {
    for (const file of files) {
        const day = findDay(file.journal, addition.date);
        const session = day ? findSession(day, addition.session.sessionId) : undefined;
        if (session) {
            const isStored = containsEntry(session, entry);
            if (isStored)
                return true;
        }
    }
    return false;
}

function filterNewEntries(files: WeekFile[], addition: JournalAddition): JournalEntry[] {
    const newEntries: JournalEntry[] = [];
    for (const entry of addition.session.items) {
        const isStored = containsStoredEntry(files, addition, entry);
        if (!isStored)
            newEntries.push(entry);
    }
    return newEntries;
}

// The newest file that holds the date, or else the newest file.
function findTargetFile(files: WeekFile[], date: string): WeekFile | undefined {
    for (let index = files.length - 1; index >= 0; index -= 1) {
        const day = findDay(files[index].journal, date);
        if (day)
            return files[index];
    }
    return files[files.length - 1];
}

function countArrows(journal: Journal): number {
    let numberOfArrows = 0;
    for (const line of renderJournal(journal).split("\n")) {
        const isArrow = /^ {2}\w+ --> \w+$/.test(line);
        if (isArrow)
            numberOfArrows += 1;
    }
    return numberOfArrows;
}

// A late entry for an older day never starts a new file.
function isSplitNeeded(newestFile: WeekFile, targetFile: WeekFile, date: string): boolean {
    if (targetFile !== newestFile)
        return false;
    const lastDay = getLastDay(newestFile.journal);
    if (date < lastDay.date)
        return false;
    return countArrows(newestFile.journal) > getArrowLimit();
}

// Moves the last day, or else the newest chat of the only day. A one chat file moves nothing.
function moveLastPart(oldJournal: Journal): JournalDay[] {
    if (oldJournal.days.length > 1)
        return oldJournal.days.splice(-1);
    const onlyDay = getLastDay(oldJournal);
    if (onlyDay.sessions.length > 1)
        return [{ date: onlyDay.date, sessions: onlyDay.sessions.splice(-1) }];
    return [];
}

// The notice names the first day of the new file. An empty new file starts with the added date.
function splitWeekFile(files: WeekFile[], oldFile: WeekFile, week: string, addedDate: string): WeekFile {
    const newFile = createWeekFile(files);
    newFile.journal.days = moveLastPart(oldFile.journal);
    const noticeDate = newFile.journal.days[0]?.date ?? addedDate;
    const diagramPath = `.claude_hooks/journal/${getWeekFileName(week, newFile.number, "mmd")}`;
    oldFile.journal.notice = { date: noticeDate, diagramPath };
    oldFile.isChanged = true;
    return newFile;
}

function selectWeekFile(files: WeekFile[], week: string, date: string): WeekFile {
    const targetFile = findTargetFile(files, date);
    if (!targetFile)
        return createWeekFile(files);
    const isSplit = isSplitNeeded(files[files.length - 1], targetFile, date);
    if (isSplit)
        return splitWeekFile(files, targetFile, week, date);
    return targetFile;
}

// Writes the newest file first, so a stopped run never loses a moved day.
function writeChangedWeekFiles(folder: string, week: string, files: WeekFile[]): void {
    for (let index = files.length - 1; index >= 0; index -= 1) {
        const file = files[index];
        if (file.isChanged) {
            const dataFile = join(folder, getWeekFileName(week, file.number, "json"));
            writeFileSync(dataFile, `${JSON.stringify(file.journal, null, 4)}\n`);
            writeFileSync(join(folder, getWeekFileName(week, file.number, "mmd")), renderJournal(file.journal));
        }
    }
}

function renameInWeekFiles(files: WeekFile[], session: JournalSession): void {
    for (const file of files) {
        const isRenamed = renameSession(file.journal, session);
        if (isRenamed)
            file.isChanged = true;
    }
}

function addToWeekFiles(folder: string, addition: JournalAddition): void {
    const week = getWeekStart(addition.date);
    const files = readWeekFiles(folder, week);
    const newEntries = filterNewEntries(files, addition);
    if (newEntries.length === 0)
        return;
    renameInWeekFiles(files, addition.session);
    const targetFile = selectWeekFile(files, week, addition.date);
    addToJournal(targetFile.journal, { date: addition.date, session: { ...addition.session, items: newEntries } });
    targetFile.isChanged = true;
    writeChangedWeekFiles(folder, week, files);
}

// The folder lock failed: Bun's recursive mkdirSync throws EEXIST when another run changes the folder.
// function createFolderLock(folder: string): Disposable {
//     const lockFolder = join(folder, "lock");
//     const deadline = Date.now() + getLockWaitMilliseconds();
//     while (mkdirSync(lockFolder, { recursive: true }) === undefined) {
//         const currentTime = Date.now();
//         if (currentTime > deadline)
//             throw new Error(`another run holds the journal lock. If no run is active, remove this folder: ${lockFolder}`);
//         Bun.sleepSync(getLockRetryMilliseconds());
//     }
//     function removeLock(): void {
//         rmdirSync(lockFolder);
//     }
//     return { [Symbol.dispose]: removeLock };
// }

// The database lock waits for other runs. The system frees it when a run is killed.
function createFolderLock(folder: string): Database {
    const lock = new Database(join(folder, "lock.sqlite"));
    lock.run(`PRAGMA busy_timeout = ${getLockWaitMilliseconds()}`);
    lock.run("BEGIN EXCLUSIVE");
    return lock;
}

function validateProjectRoot(projectRoot: string): void {
    const isFullPath = isAbsolute(projectRoot);
    if (!isFullPath)
        throw new Error(`the project root must be a full path: ${projectRoot}`);
    const isFound = existsSync(projectRoot);
    if (!isFound)
        throw new Error(`the project root does not exist: ${projectRoot}`);
}

export function updateJournalFiles(projectRoot: string, inputFile: string): void {
    validateProjectRoot(projectRoot);
    const addition: JournalAddition = JSON.parse(readFileSync(inputFile, "utf8"));
    validateAddition(addition);
    const folder = join(projectRoot, ".claude_hooks", "journal");
    mkdirSync(folder, { recursive: true });
    using lock = createFolderLock(folder);
    addToWeekFiles(folder, addition);
}

function main(): void {
    const [projectRoot, inputFile] = process.argv.slice(2);
    updateJournalFiles(projectRoot, inputFile);
}

if (import.meta.main) {
    main();
}
