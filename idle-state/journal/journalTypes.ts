export interface HandoffJournalEntry {
    promptStart: string;
    sentence: string;
    kind: string;
    proof: string;
}

export interface HandoffState {
    sessionId: string;
    journal?: HandoffJournalEntry[];
}

export interface JournalItem {
    time: string;
    sentence: string;
    kind: string;
    proof: string;
}

export interface JournalSession {
    sessionId: string;
    sessionName: string;
    startTime: string;
    items: JournalItem[];
}

export interface JournalAddition {
    date: string;
    session: JournalSession;
}

export interface PromptOrigin {
    kind: string;
    body?: string;
    senderTaskId?: string;
    asUser?: boolean;
}

export interface ContentPart {
    type: string;
    text?: string;
}

export interface LogLine {
    type?: string;
    timestamp?: string;
    customTitle?: string;
    rowSource?: string;
    origin?: PromptOrigin;
    message?: { content: string | ContentPart[] };
    attachment?: { type: string; origin?: PromptOrigin; prompt?: string | ContentPart[] };
}

export interface ChatPrompt {
    text: string;
    sentAt: Date;
}
