import { countFlagWords } from "./blockNpmTestLeadingWords.ts";

export function containsMatchingArgument(args: string[], pattern: RegExp): boolean {
    for (const arg of args) {
        const isMatch = pattern.test(arg);
        if (isMatch)
            return true;
    }
    return false;
}

function isWritingArguments(programName: string, args: string[]): boolean {
    const isTee = programName === "tee";
    if (isTee)
        return true;
    const inPlaceFlag = /^(-[a-zA-Z]*i|--in-place)/;
    const writeFlags = new Map([["sed", inPlaceFlag], ["gsed", inPlaceFlag], ["eslint", /^--fix$/], ["prettier", /^(--write|-w)$/]]);
    const writeFlag = writeFlags.get(programName);
    if (writeFlag === undefined)
        return false;
    return containsMatchingArgument(args, writeFlag);
}

// A staged restore changes only the index, unless it also restores the worktree.
function listGitRestoreWrittenArguments(args: string[]): string[] {
    const isStaged = containsMatchingArgument(args, /^(--staged|-[a-zA-Z]*S[a-zA-Z]*)$/);
    if (!isStaged)
        return args;
    const isWorktree = containsMatchingArgument(args, /^(--worktree|-[a-zA-Z]*W[a-zA-Z]*)$/);
    return isWorktree ? args : [];
}

function listGitWrittenArguments(args: string[]): string[] {
    const [subcommand, ...paths] = args;
    if (subcommand === "mv")
        return paths.slice(-1);
    if (subcommand === "restore")
        return listGitRestoreWrittenArguments(paths);
    return subcommand === "checkout" ? paths : [];
}

// The arguments that a program writes, for the programs that can be read exactly.
export function listWrittenArguments(programName: string, args: string[]): string[] {
    if (programName === "git")
        return listGitWrittenArguments(args);
    // the first two plain words of sd are the find text and the replace text
    if (programName === "sd")
        return args.slice(countFlagWords(args, 0) + 2);
    const writesLastArgumentOnly = programName === "cp" || programName === "mv";
    if (writesLastArgumentOnly)
        return args.slice(-1);
    return isWritingArguments(programName, args) ? args : [];
}
