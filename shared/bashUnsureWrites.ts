import { basename } from "node:path";
import type { CommandPart } from "./bashCommandParts.ts";
import { containsMatchingArgument, listWrittenArguments } from "./bashWrittenArguments.ts";

// A target with a variable in it. $HOME can be read, and the $ at a line end in a sed script is none.
function containsVariableTarget(part: CommandPart): boolean {
    const writtenArguments = listWrittenArguments(part.programName, part.args);
    return containsMatchingArgument([...writtenArguments, ...part.targets], /`|\$(?!HOME\b)([A-Za-z_{0-9]|$)/);
}

// A cp or mv target without a file name ending can be a folder.
function isFolderCopy(part: CommandPart): boolean {
    const isGitMove = part.programName === "git" && part.args[0] === "mv";
    const isCopy = part.programName === "cp" || part.programName === "mv" || isGitMove;
    if (!isCopy)
        return false;
    const target = part.args.at(-1) ?? "";
    const hasFileEnding = /\.\w+$/.test(target);
    return !hasFileEnding;
}

// The words that find -exec or xargs run.
function listSearchRunWords(part: CommandPart): string[] {
    if (part.programName === "xargs")
        return part.args;
    if (part.programName !== "find")
        return [];
    for (let i = 0; i < part.args.length; i++) {
        const isExec = part.args[i] === "-exec" || part.args[i] === "-execdir";
        if (isExec)
            return part.args.slice(i + 1);
    }
    return [];
}

function isSearchInPlaceRun(part: CommandPart): boolean {
    const runWords = listSearchRunWords(part);
    for (let i = 0; i < runWords.length; i++) {
        // the search adds its found paths after the words
        const written = listWrittenArguments(basename(runWords[i]), [...runWords.slice(i + 1), "{}"]);
        const writes = written.length > 0;
        if (writes)
            return true;
    }
    return false;
}

// git subcommands that change files without a name for them
function isGitTreeWrite(args: string[]): boolean {
    const [subcommand, next] = args;
    if (subcommand === "apply")
        return true;
    if (subcommand === "stash")
        return next === "pop";
    if (subcommand === "reset")
        return args.includes("--hard");
    return false;
}

function isUnreadGitWrite(part: CommandPart): boolean {
    if (part.programName !== "git")
        return false;
    // bashFolders.ts removes -C <folder> and follows that folder.
    // const hasFolderFlag = part.args[0] === "-C";
    // const args = hasFolderFlag ? part.args.slice(2) : part.args;
    // const isWriteInFolder = hasFolderFlag && listWrittenArguments("git", args).length > 0;
    // if (isWriteInFolder)
    //     return true;
    return isGitTreeWrite(part.args);
}

function isUnreadWriter(part: CommandPart): boolean {
    const isPython = /^python[\d.]*$/.test(part.programName);
    if (isPython)
        return part.args.includes("-c");
    const isPerl = part.programName === "perl";
    if (isPerl)
        return containsMatchingArgument(part.args, /^-[pnlaw0-9]*i/);
    const isAwk = part.programName === "awk" || part.programName === "gawk";
    if (!isAwk)
        return false;
    return containsMatchingArgument(part.args, /print[^|]*>/);
}

function containsOutputFileFlag(args: string[], outputFlag: RegExp): boolean {
    for (let i = 0; i < args.length; i++) {
        const isOutputFlag = outputFlag.test(args[i]);
        if (!isOutputFlag)
            continue;
        const target = args[i + 1] ?? "-";
        const isNoFile = target === "-" || target.startsWith("/dev/");
        if (!isNoFile)
            return true;
    }
    return false;
}

// -o (output file) of a program where it names a file that the program writes.
function isOutputFlagWrite(part: CommandPart): boolean {
    const programsWithOtherFlag = new Set(["rg", "grep", "egrep", "fgrep", "ps", "ssh", "find", "git", "set", "test", "[", "ls"]);
    const hasOtherFlag = programsWithOtherFlag.has(part.programName);
    if (hasOtherFlag)
        return false;
    const outputFlag = part.programName === "curl" ? /^(-[a-zA-Z]*o|--output)$/ : /^(-o|--output)$/;
    return containsOutputFileFlag(part.args, outputFlag);
}

// A command with a write sign that the reader cannot read exactly.
export function isUnsurePart(part: CommandPart): boolean {
    const checks = [containsVariableTarget, isFolderCopy, isSearchInPlaceRun, isUnreadGitWrite, isUnreadWriter, isOutputFlagWrite];
    for (const check of checks) {
        const isUnsure = check(part);
        if (isUnsure)
            return true;
    }
    return false;
}
