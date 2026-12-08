import { getShortId } from "./addToJournal.ts";
import type { JournalSession } from "./journalEntry.ts";

export enum BoxClass {
    DateDark = "dateDark",
    DateLight = "dateLight",
    SessionDark = "sessionDark",
    SessionLight = "sessionLight",
    NextDay = "nextDay",
    NextSession = "nextSession",
    YesPath = "Yes-path",
    NoPath = "No-path",
}

export interface Diagram {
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

export function getHeaderLines(): string[] {
    return [
        "flowchart TD",
        "  %% Intent: the project journal, drawn for the phone view of the Mermaid Editor.",
        "  %% updateJournal.ts draws this file from the journal data file. The next draw removes hand changes.",
        "",
    ];
}

export function getEntryClassLines(): string[] {
    return [
        "  classDef work fill:#cfe2ff,stroke:#084298,color:#000000",
        "  classDef distraction fill:#ffe0b2,stroke:#b45309,color:#000000",
        "  classDef blocked fill:#fca5a5,stroke:#b91c1c,color:#000000",
        "  classDef dropped fill:#d9d9d9,stroke:#555555,color:#000000,stroke-dasharray:5 5",
        "  classDef finished fill:#c7e9c0,stroke:#1b5e20,color:#000000",
    ];
}

export function getQuestionClassLines(): string[] {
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

export function encodeLabel(text: string): string {
    const withQuotes = text.replaceAll('"', "#quot;");
    const withBackticks = withQuotes.replaceAll("`", "#96;");
    const withLessThan = withBackticks.replaceAll("<", "#lt;");
    const withGreaterThan = withLessThan.replaceAll(">", "#gt;");
    return withGreaterThan.replaceAll(/\r?\n/g, " ");
}

export function formatCount(count: number, singular: string, plural: string): string {
    if (count === 1)
        return `1 ${singular}`;
    return `${count} ${plural}`;
}

export function getDateQuestionId(date: string): string {
    return `Q_${date.replaceAll("-", "_")}`;
}

export function getSessionQuestionId(date: string, session: JournalSession): string {
    return `${getDateQuestionId(date)}_${getShortId(session.sessionId)}`;
}

export function getChoiceId(questionId: string, answer: "Y" | "N"): string {
    return `Q_CHOICE_${questionId.slice(2)}_${answer}`;
}

export function addClass(diagram: Diagram, boxId: string, className: string): void {
    const boxIds = diagram.boxIdsByClass.get(className) ?? [];
    boxIds.push(boxId);
    diagram.boxIdsByClass.set(className, boxIds);
}

export function addArrow(diagram: Diagram, fromId: string, toId: string): void {
    diagram.arrowLines.push(`  ${fromId} --> ${toId}`);
}

// yesLabel is already encoded, because the date "Yes" box holds <br/> line breaks.
export function addQuestion(diagram: Diagram, question: Question): void {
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
