// test-helpers
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface Block { startLine: number; endLine: number; source: string }
export interface BlockKind { label: string; blocks: Block[]; open: string; close: string; markers: RegExp }

function loadBlocks(name: string): Block[] {
    return JSON.parse(readFileSync(join(import.meta.dirname, "fixtures", name), "utf8"));
}

export function getKinds(): BlockKind[] {
    return [
        { label: "css", blocks: loadBlocks("css-comment-blocks.json"), open: "/*", close: "*/", markers: /\/\*+|\*\//g },
        { label: "html", blocks: loadBlocks("html-comment-blocks.json"), open: "<!--", close: "-->", markers: /<!--|-->/g },
    ];
}

function isFirstBodyBlank(bodies: string[]): boolean {
    const hasBodies = bodies.length > 0;
    const firstIsBlank = bodies[0] === "";
    return hasBodies && firstIsBlank;
}

function isLastBodyBlank(bodies: string[]): boolean {
    const hasBodies = bodies.length > 0;
    const lastIsBlank = bodies.at(-1) === "";
    return hasBodies && lastIsBlank;
}

function listTrimmedBodies(text: string, markers: RegExp): string[] {
    const bodies: string[] = [];
    for (const line of text.split("\n")) {
        const strippedLine = line.replace(markers, "");
        bodies.push(strippedLine.trim());
    }
    while (isFirstBodyBlank(bodies))
        bodies.shift();
    while (isLastBodyBlank(bodies))
        bodies.pop();
    return bodies;
}

// Blank separators between paragraphs, ignoring blanks left behind by delimiter-only lines.
export function countParagraphs(text: string, markers: RegExp): number {
    const bodies = listTrimmedBodies(text, markers);
    let blankCount = 0;
    for (const body of bodies) {
        const isBlank = body === "";
        if (isBlank)
            blankCount++;
    }
    return blankCount;
}

export function getWords(text: string, markers: RegExp): string[] {
    const withoutMarkers = text.replace(markers, " ");
    const pieces = withoutMarkers.split(/\s+/);
    const words: string[] = [];
    for (const piece of pieces) {
        const isWord = piece !== "";
        if (isWord)
            words.push(piece);
    }
    return words;
}

export function getNonBlankLines(lines: string[]): string[] {
    const nonBlankLines: string[] = [];
    for (const line of lines) {
        const isNonBlank = line.trim() !== "";
        if (isNonBlank)
            nonBlankLines.push(line);
    }
    return nonBlankLines;
}
