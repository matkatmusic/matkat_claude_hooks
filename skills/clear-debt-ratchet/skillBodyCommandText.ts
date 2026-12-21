// The command text gives the number of helpers.
// import { parsePhaseWord, type DebtPhase } from "./debtPhases.ts";

function getDefaultMaxHelpers(): number {
    return 4;
}

function parseMaxHelpers(firstWord: string): number {
    const hasNoWord = firstWord === "";
    const maxHelpersText = hasNoWord ? String(getDefaultMaxHelpers()) : firstWord;
    const isPositiveWholeNumber = /^[1-9]\d*$/.test(maxHelpersText);
    if (!isPositiveWholeNumber)
        throw new Error(`The max number of helpers is a whole number of 1 or more, got: ${firstWord}`);
    return Number(maxHelpersText);
}

// function parseFilesPerAgent(secondWord: string | undefined): number {
//     const filesPerAgentText = secondWord ?? "1";
//     const isPositiveFileCount = /^[1-9]\d*$/.test(filesPerAgentText);
//     if (!isPositiveFileCount)
//         throw new Error(`The number of files per agent is a whole number of 1 or more, got: ${secondWord}`);
//     return Number(filesPerAgentText);
// }

// // A phase word can come first: /clear-debt-ratchet [phase word] [max helpers] [files per helper].
// export function parseCommandText(commandText: string): { maxHelpers: number; filesPerAgent: number; onlyPhase: DebtPhase | undefined } {
//     const words = commandText.trim().split(/\s+/);
//     const isPhaseFirst = /^[a-z]/i.test(words[0]);
//     const onlyPhase = isPhaseFirst ? parsePhaseWord(words.shift()!) : undefined;
//     const [firstWord = "", secondWord] = words;
//     const maxHelpers = parseMaxHelpers(firstWord);
//     const filesPerAgent = parseFilesPerAgent(secondWord);
//     return { maxHelpers, filesPerAgent, onlyPhase };
// }

// function validateOtherWords(otherWords: string[]): void {
//     for (const word of otherWords) {
//         const isPositiveWholeNumber = /^[1-9]\d*$/.test(word);
//         if (!isPositiveWholeNumber)
//             throw new Error(`/clear-debt-ratchet takes <max helpers> <files per helper>, got the word: ${word}`);
//     }
// }

// export function parseCommandText(commandText: string): { maxHelpers: number; filesPerAgent: number } {
//     const [firstWord = "", secondWord, ...otherWords] = commandText.trim().split(/\s+/);
//     const maxHelpers = parseMaxHelpers(firstWord);
//     const filesPerAgent = parseFilesPerAgent(secondWord);
//     validateOtherWords(otherWords);
//     return { maxHelpers, filesPerAgent };
// }

export function parseCommandText(commandText: string): { helperCount: number } {
    const [firstWord = "", ...otherWords] = commandText.trim().split(/\s+/);
    const helperCount = parseMaxHelpers(firstWord);
    if (otherWords.length > 0)
        throw new Error(`/clear-debt-ratchet takes <helpers>, got the extra word: ${otherWords[0]}`);
    return { helperCount };
}
