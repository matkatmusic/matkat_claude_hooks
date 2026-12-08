import { addArrow, addClass, addQuestion, BoxClass, encodeLabel, formatCount, getChoiceId, getDateQuestionId, getEntryClassLines, getHeaderLines, getQuestionClassLines, getSessionQuestionId } from "./diagramBoxes.ts";
import type { Diagram } from "./diagramBoxes.ts";
import type { Journal, JournalDay, JournalEntry, JournalNotice, JournalSession } from "./journalEntry.ts";

function addNotVerifiedStyle(diagram: Diagram, entryId: string, entry: JournalEntry): void {
    // a style line, not a second class: the Mermaid Editor allows one color name for each box
    if (entry.notVerified !== undefined)
        diagram.boxLines.push(`    style ${entryId} stroke:#ff0000,stroke-width:6px`);
}

function getEntryNote(date: string, entry: JournalEntry): string {
    let note = `date: ${date}`;
    if (entry.proof)
        note += `<br/>proof: ${entry.proof}`;
    if (entry.kindUncertain)
        note += "<br/>(kind uncertain)";
    if (entry.notVerified !== undefined)
        note += `<br/>not verified: ${entry.notVerified}`;
    return note;
}

function getEntryLabelText(entry: JournalEntry): string {
    const labelText = `${entry.time} ${entry.sentence}`;
    if (entry.notVerified !== undefined)
        return `NOT VERIFIED ${labelText}`;
    return labelText;
}

function addEntryBox(diagram: Diagram, date: string, entryId: string, entry: JournalEntry): void {
    const note = getEntryNote(date, entry);
    const props = { blockId: entryId, note, alignment: "center", justification: "left" };
    const label = encodeLabel(getEntryLabelText(entry));
    diagram.boxLines.push(`    %% ==props==: ${JSON.stringify(props)}`);
    diagram.boxLines.push(`    ${entryId}["${label}"]`);
    addClass(diagram, entryId, entry.kind);
    addNotVerifiedStyle(diagram, entryId, entry);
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

export function getLastDay(journal: Journal): JournalDay {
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
