import { basename } from "node:path";

function matchRunnerWord(word: string, runnerWords: string[], i: number): boolean {
    const isSameWord = word === runnerWords[i];
    if (isSameWord)
        // continue;
        return true;
    // "run test" also covers "run test:unit"; test:baseline filters known failures itself, so it stays untouched
    const followsRun = runnerWords[i - 1] === "run";
    const isNamedTestScript = word.startsWith("test:");
    const isBaselineScript = word === "test:baseline";
    const isRunOfTestScript = followsRun && isNamedTestScript;
    const isRunOfUnfilteredTestScript = isRunOfTestScript && !isBaselineScript;
    return isRunOfUnfilteredTestScript;
}

function matchOneRunner(words: string[], start: number, runnerWords: string[]): boolean {
    for (let i = 0; i < runnerWords.length; i++) {
        let word = (words[start + i] ?? "").split(/[<>]/)[0];
        const isProgramWord = i === 0;
        if (isProgramWord)
            word = basename(word);
        const isMatch = matchRunnerWord(word, runnerWords, i);
        if (!isMatch)
            return false;
    }
    return true;
}

export function matchRunnerWords(words: string[], start: number): boolean {
    // The Bash path and the ctx_execute path both read this list.
    const testRunnerWords = [
        "jest", "vitest", "mocha", "pytest", "--test", "make test",
        "npm test", "npm t", "npm run test", "yarn test", "yarn run test",
        "pnpm test", "pnpm run test", "bun test", "bun run test",
    ];
    for (const runner of testRunnerWords) {
        const isMatch = matchOneRunner(words, start, runner.split(" "));
        if (isMatch)
            return true;
    }
    return false;
}

// Cuts code at quotes, commas and brackets, so spawn("bun", ["test"]) reads as: spawn bun test.
export function containsTestRunnerWord(text: string): boolean {
    const words = text.split(/[^\w./:-]+/);
    for (let i = 0; i < words.length; i++) {
        const isRunnerStart = matchRunnerWords(words, i);
        if (isRunnerStart)
            return true;
    }
    return false;
}
