// test-helpers
import { writeFileSync } from "node:fs";
import path from "node:path";
import { tmux_lib } from "./external/tmux_lib/tmuxLib.ts";
import { getContextPercentPattern, getContextWarningPattern, getFillerColumnCount, getFillerFileCount, getFillerLineCount, getToastBoxPattern, getToastGoneWaitSeconds, getToastPollSeconds } from "./strangerConstants.ts";

export function getPaneContextPercent(name: string): number {
    const found = getContextPercentPattern().exec(tmux_lib.tmux_capturePane(name));
    if (found === null) {
        throw new Error(`no context percent on the screen of pane ${name}`);
    }
    return Number(found[1]);
}

// The context-exit mod keeps its latest warning on the status line, so the screen shows the last level.
export function readWarningLevel(screen: string): number | null {
    for (const line of screen.split("\n")) {
        const isWarningLine = line.includes("context-exit:");
        if (!isWarningLine) {
            continue;
        }
        const found = getContextWarningPattern().exec(line);
        if (found !== null) {
            return Number(found[1]);
        }
    }
    return null;
}

function createFillerWord(fileIndex: number, line: number, column: number): string {
    let number = (line * 7919 + column * 104729 + fileIndex * 1000003 + 12345) % 11881376;
    let word = "";
    for (let letter = 0; letter < 5; letter++) {
        word += String.fromCharCode(97 + (number % 26));
        number = Math.floor(number / 26);
    }
    return word;
}

export function writeFillerFiles(project: string): void {
    for (let fileIndex = 1; fileIndex <= getFillerFileCount(); fileIndex++) {
        let text = "";
        for (let line = 0; line < getFillerLineCount(); line++) {
            const words: string[] = [];
            for (let column = 0; column < getFillerColumnCount(); column++) {
                words.push(createFillerWord(fileIndex, line, column));
            }
            text += words.join(" ") + "\n";
        }
        writeFileSync(path.join(project, `filler${fileIndex}.txt`), text);
    }
}

export function waitForToastGone(name: string): void {
    for (let waited = 0; waited < getToastGoneWaitSeconds(); waited += getToastPollSeconds()) {
        const hasToast = getToastBoxPattern().test(tmux_lib.tmux_capturePane(name));
        if (!hasToast) {
            return;
        }
        tmux_lib.sleep(getToastPollSeconds());
    }
    throw new Error(`the context-exit toast stayed on the screen of pane ${name}`);
}
