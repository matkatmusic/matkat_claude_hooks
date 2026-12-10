import { basename } from "node:path";
import { matchRunnerWords } from "./blockNpmTestRunnerWords.ts";

export function countFlagWords(words: string[], start: number): number {
    let end = start;
    while (end < words.length) {
        const isFlag = words[end].startsWith("-");
        if (!isFlag)
            break;
        end += 1;
    }
    return end - start;
}

// rtk, its flags, and a subcommand that runs the words after it, with the flags of that subcommand.
// "proxy" is the old name of "bypass". No flag of rtk itself takes a value.
function countRtkWords(words: string[], start: number): number {
    const runningSubcommands = new Set(["proxy", "bypass", "run", "test", "err", "summary"]);
    const subcommandAt = start + 1 + countFlagWords(words, start + 1);
    const runsNextWords = runningSubcommands.has(words[subcommandAt]);
    if (!runsNextWords)
        return subcommandAt - start;
    return subcommandAt + 1 + countFlagWords(words, subcommandAt + 1) - start;
}

// A wrapper command, its flags, and the values of the flags that take one.
// The value of "env -S" is a command, so -S is not in the list.
function countWrapperWords(words: string[], start: number, programName: string): number {
    const flagsWithValueByWrapper: Record<string, string[]> = {
        env: ["-u", "-C", "-P", "--unset", "--chdir"],
        exec: ["-a"],
        nice: ["-n", "--adjustment"],
        nohup: [],
        command: [],
        time: ["-o"],
        timeout: ["-k", "-s", "--kill-after", "--signal"],
    };
    const flagsWithValue = flagsWithValueByWrapper[programName];
    let end = start + 1;
    while (end < words.length) {
        const flag = words[end];
        const isFlag = flag.startsWith("-");
        if (!isFlag)
            break;
        if (programName === "command") {
            // -v and -V only print where the program is
            const printsOnly = /[vV]/.test(flag);
            if (printsOnly)
                return 0;
        }
        const takesValue = flagsWithValue.includes(flag);
        end += takesValue ? 2 : 1;
    }
    return end - start;
}

export function countSkippedWords(words: string[], start: number): number {
    const word = words[start];
    // the value of an assignment can be a path, so this test comes before basename
    const isAssignment = /^\w+=/.test(word);
    if (isAssignment)
        return 1;
    // a program can be called by its full path
    const programName = basename(word);
    if (programName === "rtk")
        return countRtkWords(words, start);
    const leadingWords = new Set(["!", "{", "if", "elif", "while", "until", "then", "do", "else"]);
    const isLeadingWord = leadingWords.has(programName);
    if (isLeadingWord)
        return 1;
    const wrappers = new Set(["env", "exec", "nice", "nohup", "command", "time"]);
    const isWrapper = wrappers.has(programName);
    if (isWrapper)
        return countWrapperWords(words, start, programName);
    const isTimeout = programName === "timeout";
    if (isTimeout)
        // the word after the flags of timeout is the time limit
        return countWrapperWords(words, start, programName) + 1;
    return 0;
}

// Skips VAR=value words, shell keywords and wrapper commands that stand before the real command.
export function removeLeadingWords(words: string[]): string[] {
    let start = 0;
    while (start < words.length) {
        const skippedCount = countSkippedWords(words, start);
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
