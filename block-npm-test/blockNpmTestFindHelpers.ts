import { isAbsolute, join } from "node:path";
import { homedir } from "node:os";

export interface TestRun { file?: string; cwd?: string; env: Record<string, string>; extraArgs?: string[]; isBunTest?: boolean; runnerWords?: string[] }

function collectEnvAssignments(words: string[], env: Record<string, string>): number {
    let wordIndex = 0;
    while (wordIndex < words.length) {
        const isAssignment = /^\w+=/.test(words[wordIndex]);
        if (!isAssignment)
            break;
        const eq = words[wordIndex].indexOf("=");
        env[words[wordIndex].slice(0, eq)] = words[wordIndex].slice(eq + 1);
        wordIndex++;
    }
    return wordIndex;
}

function findTestFile(words: string[]): string | undefined {
    // let file: string | undefined;
    for (const word of words) {
        const isTestFile = /\.(test|spec)\./.test(word);
        if (isTestFile) {
            const isGlob = word.includes("*");
            if (!isGlob) {
                // file = word;
                // break;
                return word;
            }
        }
    }
    return undefined;
}

function appendWordsWithoutRedirects(coreWords: string[], wordsWithoutRedirects: string[]) {
    let skipNext = false;
    for (const word of coreWords) {
        if (skipNext) {
            skipNext = false;
            continue;
        }
        const isRedirect = /[<>]/.test(word);
        if (isRedirect) {
            skipNext = /[<>]$/.test(word);
            continue;
        }
        wordsWithoutRedirects.push(word);
    }
}

function findExtraArgs(wordsWithoutRedirects: string[], file: string | undefined): string[] | undefined {
    const rest: string[] = [];
    const argWords = wordsWithoutRedirects.slice(2);
    for (const word of argWords) {
        const isChosenFile = word === file;
        const isTestFileWord = /\.(test|spec)\./.test(word);
        const hasGlobStar = word.includes("*");
        const isGlobTestFile = isTestFileWord && hasGlobStar;
        const isKeptWord = !isChosenFile && !isGlobTestFile;
        if (isKeptWord)
            rest.push(word);
    }
    // if (rest.length > 0)
    //     extraArgs = rest;
    return rest.length > 0 ? rest : undefined;
}

function replaceHomeShortcut(target: string): string {
    const isBareHome = target === "~";
    if (isBareHome)
        target = homedir();
    const isHomePath = target.startsWith("~/");
    if (isHomePath)
        target = join(homedir(), target.slice(2));
    return target;
}

function applyCdCommand(command: string[], cwd: string | undefined): string | undefined {
    const isCd = command[0] === "cd";
    if (!isCd)
        // continue;
        return cwd;
    const hasTarget = command.length > 1;
    if (!hasTarget)
        // continue;
        return cwd;
    // let target = commands[i][commands[i].length - 1];
    const target = replaceHomeShortcut(command[command.length - 1]);
    const isAbsoluteTarget = isAbsolute(target);
    if (isAbsoluteTarget)
        // cwd = target;
        return target;
    // else
    //     cwd = join(cwd ?? "", target);
    return join(cwd ?? "", target);
}

function computeRunDirectory(commands: string[][], index: number): string | undefined {
    // let cwd: string | undefined;
    let cwd: string | undefined = undefined;
    for (let i = 0; i < index; i++)
        cwd = applyCdCommand(commands[i], cwd);
    return cwd;
}

// Builds one test run: file, cwd, env, extra flags, and the typed runner.
export function buildTestRun(commands: string[][], index: number): TestRun {
    const words = commands[index];
    const env: Record<string, string> = {};
    const wordIndex = collectEnvAssignments(words, env);
    const file = findTestFile(words);
    const coreWords = words.slice(wordIndex);
    const isNodeTestCommand = (coreWords[0] === "node" || coreWords[0] === "tsx") && coreWords[1] === "--test";
    const isBunTestCommand = coreWords[0] === "bun" && coreWords[1] === "test";
    const wordsWithoutRedirects: string[] = [];
    appendWordsWithoutRedirects(coreWords, wordsWithoutRedirects);
    // let extraArgs: string[] | undefined;
    const takesExtraArgs = isNodeTestCommand || isBunTestCommand;
    // if (takesExtraArgs) {
    const extraArgs = takesExtraArgs ? findExtraArgs(wordsWithoutRedirects, file) : undefined;
    // }
    // const keepsTypedRunner = file !== undefined && !takesExtraArgs;
    const keepsTypedRunner = true;
    return { file, cwd: computeRunDirectory(commands, index), env, ...(extraArgs ? { extraArgs } : {}), ...(isBunTestCommand ? { isBunTest: true } : {}), ...(keepsTypedRunner ? { runnerWords: wordsWithoutRedirects } : {}) };
}
