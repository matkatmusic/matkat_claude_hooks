export function isDialogOpen(screen: string): boolean {
    const screenWithoutWhiteSpace = screen.replace(/\s/g, "");
    return screenWithoutWhiteSpace.includes("Esctocancel");
}

function findLastPromptLineIndex(lines: string[]): number {
    for (let lineIndex = lines.length - 1; lineIndex >= 0; lineIndex--) {
        const lineStartsWithPrompt = lines[lineIndex].trimStart().startsWith("❯");
        if (lineStartsWithPrompt)
            return lineIndex;
        // a long text scrolls the prompt mark out, and the top border says how many lines are above
        const lineIsScrolledBoxBorder = /^─+ ↑ \d+ more /.test(lines[lineIndex]);
        if (lineIsScrolledBoxBorder)
            return lineIndex;
    }
    return -1;
}

export function isMessageInInputBox(screen: string, text: string): boolean {
    const lines = screen.split("\n");
    const promptLineIndex = findLastPromptLineIndex(lines);
    if (promptLineIndex === -1)
        return false;
    const promptLine = lines[promptLineIndex];
    const textStart = text.split("\n")[0].slice(0, 20);
    const lineHoldsTextStart = promptLine.includes(textStart);
    const lineShowsPastedTextMarker = promptLine.includes("[Pasted text");
    const boxLines = lines.slice(promptLineIndex);
    const boxWithoutWhiteSpace = boxLines.join("").replace(/\s/g, "");
    const boxHoldsTextEnd = boxWithoutWhiteSpace.includes(text.replace(/\s/g, "").slice(-20));
    return lineHoldsTextStart || lineShowsPastedTextMarker || boxHoldsTextEnd;
}

export function isChatBusy(screen: string): boolean {
    // only a status line starts with a spinner mark at the first column: chat text is indented
    const screenShowsBusyLine = /^[✻✽✶✳✢·] .*…\s*\(\d+[ms]/m.test(screen);
    const lines = screen.split("\n");
    const promptLineIndex = findLastPromptLineIndex(lines);
    if (promptLineIndex === -1)
        return screenShowsBusyLine;
    const footerLines = lines.slice(promptLineIndex + 1);
    const footerShowsInterruptHint = footerLines.join("\n").includes("esc to interrupt");
    return screenShowsBusyLine || footerShowsInterruptHint;
}

export function isInputBoxEmpty(screen: string): boolean {
    const lines = screen.split("\n");
    const promptLineIndex = findLastPromptLineIndex(lines);
    if (promptLineIndex === -1)
        return false;
    const textAfterPrompt = lines[promptLineIndex].trimStart().slice(1);
    return textAfterPrompt.trim() === "";
}

export function removeDimText(screenWithEscapeCodes: string): string {
    // const screenWithoutDimRuns = screenWithEscapeCodes.replace(/\x1b\[2m[^\x1b]*/g, "");
    // a dim run's reset code can be on the next line: stop at the line break
    const screenWithoutDimRuns = screenWithEscapeCodes.replace(/\x1b\[2m[^\x1b\n]*/g, "");
    const plainScreen = screenWithoutDimRuns.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
    return plainScreen;
}

export function isBackgroundWorkDialogOpen(screen: string): boolean {
    const screenWithoutWhiteSpace = screen.replace(/\s/g, "");
    const screenShowsBackgroundWorkDialog = screenWithoutWhiteSpace.includes("Backgroundworkisrunning");
    return screenShowsBackgroundWorkDialog;
}
