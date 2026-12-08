import { basename } from "node:path";
import { matchRunnerWords } from "./blockNpmTestRunnerWords.ts";

function countSkippedWords(word: string): number {
    const leadingWords = new Set(["!", "{", "if", "elif", "while", "until", "then", "do", "else", "time", "env", "exec", "nohup", "command", "rtk"]);
    const isAssignment = /^\w+=/.test(word);
    const isLeadingWord = leadingWords.has(word);
    const isSkippedWord = isAssignment || isLeadingWord;
    if (isSkippedWord)
        return 1;
    const isTimeout = word === "timeout";
    if (isTimeout)
        // the word after timeout is the time limit
        return 2;
    return 0;
}

// Skips VAR=value words, shell keywords and wrapper commands that stand before the real command.
function removeLeadingWords(words: string[]): string[] {
    let start = 0;
    while (start < words.length) {
        const skippedCount = countSkippedWords(words[start]);
        const isCommandWord = skippedCount === 0;
        if (isCommandWord)
            break;
        start += skippedCount;
    }
    return words.slice(start);
}

function removeLeadingFlags(words: string[]): string[] {
    const flagsWithValue = new Set(["--cwd", "--prefix", "--dir", "-C", "--filter"]);
    let start = 0;
    while (start < words.length) {
        const isFlag = words[start].startsWith("-");
        if (!isFlag)
            break;
        const takesValue = flagsWithValue.has(words[start]);
        if (takesValue)
            start += 1;
        start += 1;
    }
    return words.slice(start);
}

// // Leading VAR=value words are skipped; then the first words must be a JavaScript test runner.

function countNodeFlagWords(word: string): number {
    const nodeFlagsWithValue = new Set(["--import", "--require", "-r", "--loader", "--experimental-loader"]);
    const takesValue = nodeFlagsWithValue.has(word);
    if (takesValue)
        return 2;
    const isFlag = word.startsWith("-");
    if (isFlag)
        return 1;
    return 0;
}

// --test counts only before the script name, so node -e '... --test ...' stays untouched.
function containsNodeTestFlag(restWords: string[]): boolean {
    let i = 0;
    while (i < restWords.length) {
        const isTestFlag = restWords[i] === "--test";
        if (isTestFlag)
            return true;
        const flagWordCount = countNodeFlagWords(restWords[i]);
        const isScriptName = flagWordCount === 0;
        if (isScriptName)
            return false;
        i += flagWordCount;
    }
    return false;
}

function isPythonModuleRunner(restWords: string[]): boolean {
    const isModuleRun = restWords[0] === "-m";
    if (isModuleRun)
        return isRunner(restWords.slice(1));
    return false;
}

function matchManagerCommandWords(programName: string, managerWords: string[]): boolean {
    const isRunWord = managerWords[0] === "run" || managerWords[0] === "run-script";
    if (isRunWord)
        return matchRunnerWords([programName, "run", ...removeLeadingFlags(managerWords.slice(1))], 0);
    return matchRunnerWords([programName, ...managerWords], 0);
}

function isPackageManagerRunner(programName: string, restWords: string[]): boolean {
    const launchWords = new Set(["exec", "x", "dlx"]);
    const managerWords = removeLeadingFlags(restWords);
    const isLaunch = launchWords.has(managerWords[0]);
    if (isLaunch)
        return isRunner(removeLeadingFlags(managerWords.slice(1)));
    const isYarn = programName === "yarn";
    if (isYarn) {
        // "yarn jest" runs the jest program
        const runsRunnerProgram = matchRunnerWords(managerWords, 0);
        if (runsRunnerProgram)
            return true;
    }
    return matchManagerCommandWords(programName, managerWords);
}

function isPythonOrManagerRunner(programName: string, commandWords: string[]): boolean {
    const packageManagers = new Set(["npm", "yarn", "pnpm", "bun"]);
    const restWords = commandWords.slice(1);
    const isPython = programName === "python" || programName === "python3";
    if (isPython)
        return isPythonModuleRunner(restWords);
    const isPackageManager = packageManagers.has(programName);
    if (isPackageManager)
        return isPackageManagerRunner(programName, restWords);
    return matchRunnerWords(commandWords, 0);
}

// The first real words of the command must be a test runner.
export function isRunner(words: string[]): boolean {
    const commandWords = removeLeadingWords(words);
    const programName = basename(commandWords[0] ?? "");
    const restWords = commandWords.slice(1);
    const isNodeCommand = programName === "node";
    const isTsxCommand = programName === "tsx";
    const isNodeLikeCommand = isNodeCommand || isTsxCommand;
    if (isNodeLikeCommand)
        return containsNodeTestFlag(restWords);
    const isPackageLauncher = programName === "npx" || programName === "bunx";
    if (isPackageLauncher)
        return isRunner(removeLeadingFlags(restWords));
    return isPythonOrManagerRunner(programName, commandWords);
}
