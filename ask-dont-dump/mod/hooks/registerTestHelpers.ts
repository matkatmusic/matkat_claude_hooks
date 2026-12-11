// test-helpers
export function getFileDoesNotExist() {
    return { value: false };
}

export function getSessionRootPath() {
    return { value: '/work/p' };
}

export function getSessionIdText() {
    return { value: 'sess-9' };
}

export function getFixedClockTime() {
    return { value: Date.UTC(2026, 0, 2, 3, 4, 5) };
}

export function getTurnAnswerText(_$: unknown, e: { answer: string }) {
    return { text: e.answer };
}

export function getEndedSessionId(_$: unknown, e: { sessionId: string }) {
    return { sessionId: e.sessionId };
}
