import { basename } from "node:path";
import { countFlagWords, countSkippedWords, removeLeadingWords } from "../shared/blockNpmTestLeadingWords.ts";
import { splitSimpleCommands } from "../shared/blockNpmTestSplit.ts";

// function isShellScriptCommand(words: string[]): boolean {
//     const shells = new Set(["bash", "sh", "zsh"]);
//     const isShell = shells.has(basename(words[0] ?? ""));
//     const flag = words[1] ?? "";
//     const startsWithDash = flag.startsWith("-");
//     const isLongFlag = flag.startsWith("--");
//     const hasCommandLetter = flag.includes("c");
//     const isDashFlagWithC = startsWithDash && hasCommandLetter;
//     const isCommandFlag = isDashFlagWithC && !isLongFlag;
//     const isShellScript = isShell && isCommandFlag;
//     return isShellScript;
// }

// Where the script text of "bash -x -c TEXT" starts, or -1.
function findShellScriptStart(words: string[]): number {
    const shells = new Set(["bash", "sh", "zsh"]);
    const isShell = shells.has(basename(words[0] ?? ""));
    if (!isShell)
        return -1;
    return findCommandFlagValueStart(words);
}

// Where the word after the "-c" flag of a shell command is, or -1.
function findCommandFlagValueStart(words: string[]): number {
    let i = 1;
    while (i < words.length) {
        const flag = words[i];
        const isFlag = /^[-+]/.test(flag);
        if (!isFlag)
            return -1;
        const isCommandFlag = /^-[^-]*c/.test(flag);
        if (isCommandFlag)
            return i + 1;
        // "-o pipefail" and "--rcfile FILE": the next word is the value of the flag
        const takesValue = /^[-+](?:[^-]*[oO]|-rcfile|-init-file)$/.test(flag);
        i += takesValue ? 2 : 1;
    }
    return -1;
}

// Where rtk stands behind VAR=value words and wrapper commands, or -1.
function findRtkWord(words: string[]): number {
    let start = 0;
    while (start < words.length) {
        // rtk, or a path to rtk; not VAR=/path/rtk
        const rtkWordPattern = /^(?:[^=]*\/)?rtk$/;
        const isRtkWord = rtkWordPattern.test(words[start]);
        if (isRtkWord)
            return start;
        const skippedCount = countSkippedWords(words, start);
        if (skippedCount === 0)
            return -1;
        start += skippedCount;
    }
    return -1;
}

// The text of "-c TEXT", "--command TEXT", "--command=TEXT" or "-cTEXT" among the flags of "rtk run".
function findRtkRunText(words: string[], runAt: number): string | undefined {
    let i = runAt + 1;
    while (i < words.length) {
        // the text is joined to the flag, or it is the next word
        const commandFlag = /^(?:--command=?|-c=?)(.*)$/.exec(words[i]);
        if (commandFlag !== null)
            return commandFlag[1] || words[i + 1];
        const isFlag = words[i].startsWith("-");
        if (!isFlag)
            return undefined;
        i += words[i] === "--shell" ? 2 : 1;
    }
    return undefined;
}

// After rtk and its subcommand, bash -c or one quoted word is a script too.
function parseRtkWords(words: string[]): string[][] {
    const innerWords = removeLeadingWords(words);
    const isInnerShellScript = findShellScriptStart(innerWords) !== -1;
    if (isInnerShellScript)
        return parseShellScripts([innerWords]);
    const isOneWord = innerWords.length === 1;
    if (isOneWord) {
        const holdsMoreWords = innerWords[0].includes(" ");
        if (holdsMoreWords)
            return parseShellScripts(splitSimpleCommands(innerWords[0]));
    }
    return [words];
}

function parseRtkCommand(words: string[], rtkAt: number): string[][] {
    const subcommandAt = rtkAt + 1 + countFlagWords(words, rtkAt + 1);
    if (words[subcommandAt] === "run") {
        const runText = findRtkRunText(words, subcommandAt);
        if (runText !== undefined)
            return parseShellScripts(splitSimpleCommands(runText));
    }
    return parseRtkWords(words);
}

function parseShellCommand(words: string[]): string[][] {
    const rtkAt = findRtkWord(words);
    if (rtkAt !== -1)
        return parseRtkCommand(words, rtkAt);
    const commandWords = removeLeadingWords(words);
    const scriptStart = findShellScriptStart(commandWords);
    if (scriptStart !== -1)
        return parseShellScripts(splitSimpleCommands(commandWords.slice(scriptStart).join(" ")));
    if (commandWords[0] === "eval")
        return parseShellScripts(splitSimpleCommands(commandWords.slice(1).join(" ")));
    return [words];
}

// bash -c "a && b" becomes the simple commands of "a && b", in place.
export function parseShellScripts(commands: string[][]): string[][] {
    const result: string[][] = [];
    for (const words of commands)
        result.push(...parseShellCommand(words));
    return result;
}
