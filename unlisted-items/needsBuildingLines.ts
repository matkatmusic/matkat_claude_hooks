// Lowercase substrings; the message is lowercased before matching.
export function getNeedsBuildingPhrases(): string[] {
    return [
        "still needs",
        "not yet built",
        "not built yet",
        "remains to",
        "left to do",
        "todo:",
        "follow-up:",
        "next step:",
        "needs to be written",
        "needs to be added",
    ];
}

interface QuoteScanState { kept: string; closer: string }

function getQuoteCloser(char: string): string {
    const quoteClosers: Record<string, string> = { '"': '"', "“": "”", "`": "`" };
    return quoteClosers[char] ?? "";
}

function appendCharInsideQuote(state: QuoteScanState, char: string): void {
    const isCloser = char === state.closer;
    if (isCloser)
        state.closer = "";
    state.kept += char === "\n" ? "\n" : " ";
}

function appendCharOutsideQuote(state: QuoteScanState, char: string): void {
    const opened = getQuoteCloser(char);
    const isOpener = opened !== "";
    if (isOpener) {
        state.closer = opened;
        state.kept += " ";
        return;
    }
    state.kept += char;
}

function removeQuotedText(message: string): string {
    const state: QuoteScanState = { kept: "", closer: "" };
    for (const char of message) {
        const isInQuote = state.closer !== "";
        if (isInQuote)
            appendCharInsideQuote(state, char);
        else
            appendCharOutsideQuote(state, char);
    }
    return state.kept;
}

function containsNeedsBuildingPhrase(loweredLine: string): boolean {
    for (const phrase of getNeedsBuildingPhrases()) {
        const isPhraseFound = loweredLine.includes(phrase);
        if (isPhraseFound)
            return true;
    }
    return false;
}

export function findNeedsBuildingLines(message: string): string[] {
    const lines = message.split("\n");
    const unquotedLines = removeQuotedText(message).split("\n");
    const matches: string[] = [];
    for (let i = 0; i < lines.length; i++) {
        const lowered = unquotedLines[i].toLowerCase();
        const hasPhrase = containsNeedsBuildingPhrase(lowered);
        if (hasPhrase)
            matches.push(lines[i].trim());
    }
    return matches;
}
