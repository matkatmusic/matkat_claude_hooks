import { getNeedsBuildingPhrases } from "./needsBuildingLines.ts";

function getStopWords(): Set<string> {
    return new Set([
        "about", "after", "again", "also", "because", "before", "being", "could", "doing", "each",
        "every", "from", "have", "having", "into", "just", "more", "most", "other", "should",
        "still", "than", "that", "their", "them", "then", "there", "these", "they", "this",
        "those", "through", "under", "until", "were", "what", "when", "where", "which", "while",
        "will", "with", "without", "would", "needs", "needed", "need", "built", "building", "build",
    ]);
}

function isStrippableSuffix(stem: string, suffix: string): boolean {
    const isLongEnough = stem.length - suffix.length >= 3;
    const isSuffixed = stem.endsWith(suffix);
    const isDoubleS = suffix === "s" && stem.endsWith("ss");
    const isStrippable = isSuffixed && isLongEnough;
    return isStrippable && !isDoubleS;
}

function getWordStem(word: string): string {
    const stemSuffixes = ["ing", "ed", "es", "s"];
    let stem = word;
    for (const suffix of stemSuffixes) {
        const isStrippable = isStrippableSuffix(stem, suffix);
        if (isStrippable) {
            stem = stem.slice(0, stem.length - suffix.length);
            break;
        }
    }
    const hasTrailingE = stem.endsWith("e") && stem.length > 3;
    return hasTrailingE ? stem.slice(0, stem.length - 1) : stem;
}

function removeNeedsBuildingPhrases(text: string): string {
    let lowered = text.toLowerCase();
    for (const phrase of getNeedsBuildingPhrases())
        lowered = lowered.split(phrase).join(" ");
    return lowered;
}

function getContentStems(text: string, minimumWordLength: number): string[] {
    const pieces = removeNeedsBuildingPhrases(text).split(/[^a-z]+/);
    const stopWords = getStopWords();
    const stems: string[] = [];
    for (const piece of pieces) {
        const isLongEnough = piece.length >= minimumWordLength;
        const isStopWord = stopWords.has(piece);
        const isContentWord = isLongEnough && !isStopWord;
        if (isContentWord)
            stems.push(getWordStem(piece));
    }
    return stems;
}

function countSharedStems(lineStems: Set<string>, subjectStems: Set<string>): number {
    let sharedCount = 0;
    for (const lineStem of lineStems) {
        const isShared = subjectStems.has(lineStem);
        if (isShared)
            sharedCount++;
    }
    return sharedCount;
}

export function isListed(line: string, subjects: string[], minimumWordLength: number, minimumSharedWords: number): boolean {
    const minimumLineShareRatio = 0.5;
    const lineStems = new Set(getContentStems(line, minimumWordLength));
    for (const subject of subjects) {
        const subjectStems = new Set(getContentStems(subject, minimumWordLength));
        const sharedCount = countSharedStems(lineStems, subjectStems);
        const shareRatio = sharedCount / lineStems.size;
        const isEnoughShared = sharedCount >= minimumSharedWords;
        const isEnoughRatio = shareRatio >= minimumLineShareRatio;
        const isMatch = isEnoughShared && isEnoughRatio;
        if (isMatch)
            return true;
    }
    return false;
}
