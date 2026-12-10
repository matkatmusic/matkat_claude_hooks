import { basename } from "node:path";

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

// rtk, its flags, and a subcommand that runs the next words, with the flags of that subcommand.
function countRtkWords(words: string[], start: number): number {
    const runningSubcommands = new Set(["proxy", "bypass", "run", "test", "err", "summary"]);
    const subcommandAt = start + 1 + countFlagWords(words, start + 1);
    const runsNextWords = runningSubcommands.has(words[subcommandAt]);
    if (!runsNextWords)
        return subcommandAt - start;
    return subcommandAt + 1 + countFlagWords(words, subcommandAt + 1) - start;
}

// A wrapper command, its flags, and flag values. Env -S takes a command, so it is not listed.
function isFlagWithValue(programName: string, flag: string): boolean {
    const flagsWithValueByWrapper: Record<string, string[]> = {
        env: ["-u", "-C", "-P", "--unset", "--chdir"],
        exec: ["-a"],
        nice: ["-n", "--adjustment"],
        nohup: [],
        command: [],
        time: ["-o"],
        timeout: ["-k", "-s", "--kill-after", "--signal"],
    };
    return flagsWithValueByWrapper[programName].includes(flag);
}

function isLocationQueryFlag(programName: string, flag: string): boolean {
    if (programName !== "command")
        return false;
    // -v and -V only print where the program is
    const printsOnly = /[vV]/.test(flag);
    return printsOnly;
}

function countWrapperWords(words: string[], start: number, programName: string): number {
    let end = start + 1;
    while (end < words.length) {
        const flag = words[end];
        const isFlag = flag.startsWith("-");
        if (!isFlag)
            break;
        const printsLocationOnly = isLocationQueryFlag(programName, flag);
        if (printsLocationOnly)
            return 0;
        const takesValue = isFlagWithValue(programName, flag);
        end += takesValue ? 2 : 1;
    }
    return end - start;
}

function countKeywordOrWrapperWords(words: string[], start: number, programName: string): number {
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
    return countKeywordOrWrapperWords(words, start, programName);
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
