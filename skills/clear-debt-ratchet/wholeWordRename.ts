// Replaces old file names with new names in code text. It reads no structure.
import { basename, extname } from "node:path";
import { RefusedRenameError } from "./refusedRenameError.ts";

// wordStems change everywhere. stringStems change only their letter case, so they change only inside strings.
export interface StemMaps {
    wordStems: Map<string, string>;
    stringStems: Map<string, string>;
}

export function isCodeFile(filePath: string): boolean {
    const codePattern = /\.(py|ts|tsx|mts|cts|js|jsx|mjs|cjs|sh)$/;
    return codePattern.test(filePath);
}

function readStem(filePath: string): string {
    return basename(filePath, extname(filePath));
}

function addStem(stems: StemMaps, oldStem: string, newStem: string): void {
    const knownStem = stems.wordStems.get(oldStem) ?? stems.stringStems.get(oldStem);
    const isOtherName = knownStem !== undefined && knownStem !== newStem;
    if (isOtherName)
        throw new RefusedRenameError(`${oldStem} gets two new names: ${knownStem} and ${newStem}.`);
    const isCaseOnly = oldStem.toLowerCase() === newStem.toLowerCase();
    const stemMap = isCaseOnly ? stems.stringStems : stems.wordStems;
    stemMap.set(oldStem, newStem);
}

export function listStemMaps(renames: Map<string, string>): StemMaps {
    const stems: StemMaps = { wordStems: new Map(), stringStems: new Map() };
    for (const [oldPath, newPath] of renames) {
        const oldStem = readStem(oldPath);
        const newStem = readStem(newPath);
        if (oldStem !== newStem)
            addStem(stems, oldStem, newStem);
    }
    return stems;
}

function compareByLength(first: string, second: string): number {
    return second.length - first.length;
}

function readNewStem(stems: Map<string, string>, oldStem: string): string {
    return stems.get(oldStem)!;
}

// The longest old stem comes first, so a stem that holds another stem wins.
function replaceStems(text: string, stems: Map<string, string>, wordCharacters: string): string {
    if (stems.size === 0)
        return text;
    const escapedStems: string[] = [];
    for (const oldStem of [...stems.keys()].sort(compareByLength)) {
        const escapedStem = oldStem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // A stem with a dash is a file name, so a longer dashed name is another word.
        const stemCharacters = oldStem.includes("-") ? `${wordCharacters}\\-` : wordCharacters;
        // A match before "/" is a folder, and no folder is renamed.
        escapedStems.push(`(?<![${stemCharacters}])${escapedStem}(?![${stemCharacters}/])`);
    }
    const pattern = new RegExp(escapedStems.join("|"), "gu");
    return text.replace(pattern, readNewStem.bind(null, stems));
}

// Comments match too, so a quote inside a comment starts no string.
function getStringPattern(filePath: string): RegExp {
    const hashComments = /\.(py|sh)$/;
    const hasHashComments = hashComments.test(filePath);
    if (hasHashComments)
        return /#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g;
    return /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;
}

function replaceInPiece(stems: Map<string, string>, wordCharacters: string, piece: string): string {
    const commentStart = /^(#|\/\/|\/\*)/;
    const isComment = commentStart.test(piece);
    if (isComment)
        return piece;
    return replaceStems(piece, stems, wordCharacters);
}

export function formatCodeText(filePath: string, text: string, stems: StemMaps): string {
    // A script name can hold a dollar sign, so it is part of the word there.
    const scriptPattern = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
    const isScript = scriptPattern.test(filePath);
    const wordCharacters = isScript ? "\\p{L}\\p{N}_$" : "\\p{L}\\p{N}_";
    const wordText = replaceStems(text, stems.wordStems, wordCharacters);
    if (stems.stringStems.size === 0)
        return wordText;
    return wordText.replace(getStringPattern(filePath), replaceInPiece.bind(null, stems.stringStems, wordCharacters));
}
