#!/usr/bin/env bun
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { splitSimpleCommands } from "../block-npm-test/blockNpmTestSplit.ts";

// function removeCoAuthorLines(command: string): string {
//     const wholeLinePattern = /^[ \t]*Co-Authored-By:(?:[^\n<"]*<[^\n>]*>|[^\n"']*)[ \t]*(?:\n|$)/gim;
//     // A line that also holds a quote or other command text: remove only the trailer, so the command stays valid.
//     const sharedLinePattern = /(?<=^[ \t]*|["'])Co-Authored-By:(?:[^\n<"]*<[^\n>]*>|[^\n"']*)/gim;
//     const commandWithoutWholeLines = command.replace(wholeLinePattern, "");
//     return commandWithoutWholeLines.replace(sharedLinePattern, "");
// }

// function printCommandChange(toolInput: object, newCommand: string): void {
//     const hookSpecificOutput = {
//         hookEventName: "PreToolUse",
//         permissionDecision: "allow",
//         permissionDecisionReason: "The Co-Authored-By line was removed from the commit command.",
//         updatedInput: { ...toolInput, command: newCommand },
//     };
//     console.log(JSON.stringify({ hookSpecificOutput }));
// }

function printDenyDecision(reason = "Remove the Co-Authored-By line from the commit message, then commit again."): void {
    const hookSpecificOutput = {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
    };
    console.log(JSON.stringify({ hookSpecificOutput }));
}

function containsCoAuthorLine(text: string): boolean {
    return /co-authored-by:/i.test(text);
}

function getMessageSubcommands(): string[] {
    return ["commit-tree", "commit", "merge", "tag", "cherry-pick", "revert", "notes"];
}

function getGlobalFlagsWithValue(): string[] {
    return ["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--config-env"];
}

function containsGitMessageCommand(command: string): boolean {
    const shellWord = `(?:"[^"]*"|'[^']*'|[^\\s"';&|()])+`;
    const globalFlag = `\\s+(?:(?:${getGlobalFlagsWithValue().join("|")})\\s+${shellWord}|-${shellWord})`;
    const subcommands = getMessageSubcommands().join("|");
    const pattern = new RegExp(`\\bgit\\b(?:${globalFlag})*\\s+(?:${subcommands})(?![-\\w])`);
    return pattern.test(command);
}

// a message such as "-F notes" must not be read as a file flag
function removeMessageValues(args: string[]): string[] {
    const keptArgs: string[] = [];
    for (let i = 0; i < args.length; i++) {
        keptArgs.push(args[i]);
        const takesMessage = /^(?:--message|-[aeinopqsvz]*m)$/.test(args[i]);
        if (takesMessage)
            i++;
    }
    return keptArgs;
}

function findFlaggedFiles(args: string[], flagPattern: RegExp): string[] {
    const files: string[] = [];
    for (let i = 0; i < args.length; i++) {
        const fileFlag = args[i].match(flagPattern);
        if (!fileFlag)
            continue;
        // a flag with no word after it (backticks) gets "~": no file has that path
        const file = fileFlag[1] === "" ? args[++i] ?? "~" : fileFlag[1];
        const readsStdin = file === "-";
        if (!readsStdin)
            files.push(file);
    }
    return files;
}

function parseGlobalFlags(words: string[], folder: string): { gitFolder: string; subcommandIndex: number } {
    let gitFolder = folder;
    let index = words.indexOf("git") + 1;
    while (words[index]?.startsWith("-")) {
        const changesGitFolder = words[index] === "-C";
        if (changesGitFolder)
            gitFolder = resolve(gitFolder, words[index + 1]);
        const takesValue = getGlobalFlagsWithValue().includes(words[index]);
        index += takesValue ? 2 : 1;
    }
    return { gitFolder, subcommandIndex: index };
}

function findGitMessageFiles(words: string[], folder: string): string[] {
    const { gitFolder, subcommandIndex } = parseGlobalFlags(words, folder);
    const subcommand = words[subcommandIndex];
    const takesMessage = getMessageSubcommands().includes(subcommand);
    if (!takesMessage)
        return [];
    // only "git commit" has a template flag
    const flagPattern = subcommand === "commit" ? /^(?:--(?:file|template)(?:=|$)|-[aeinopqsvz]*[Ft])(.*)$/ : /^(?:--file(?:=|$)|-[aefinopqsvz]*F)(.*)$/;
    const files = findFlaggedFiles(removeMessageValues(words.slice(subcommandIndex + 1)), flagPattern);
    for (let i = 0; i < files.length; i++)
        files[i] = resolve(gitFolder, files[i]);
    return files;
}

// function findMessageFiles(command: string, cwd: string): string[] {
//     const simpleCommands = splitSimpleCommands(command);
function findMessageFiles(simpleCommands: string[][], cwd: string): string[] {
    const messageFiles: string[] = [];
    // let folder = cwd;
    for (let i = 0; i < simpleCommands.length; i++) {
        const words = simpleCommands[i];
        // const changesFolder = words[0] === "cd";
        // if (changesFolder)
        //     folder = resolve(folder, words[1] ?? "~");
        const runsGit = words.includes("git");
        if (runsGit)
            messageFiles.push(...findGitMessageFiles(words, cwd));
    }
    return messageFiles;
}

function containsCoAuthorLineInFiles(files: string[]): boolean {
    for (let i = 0; i < files.length; i++) {
        const fileHoldsLine = containsCoAuthorLine(readFileSync(files[i], "utf8"));
        if (fileHoldsLine)
            return true;
    }
    return false;
}

// function containsUnreadableFile(files: string[], hidesFolder: boolean): boolean {
function containsUnreadableFile(files: string[]): boolean {
    for (let i = 0; i < files.length; i++) {
        const isMissing = !existsSync(files[i]);
        // const isUnreadable = hidesFolder || isMissing;
        // if (isUnreadable)
        if (isMissing)
            return true;
    }
    return false;
}

// another part of the command can change the file or the folder before git reads the file
function printMessageFileDecision(command: string, cwd: string): void {
    const simpleCommands = splitSimpleCommands(command);
    const messageFiles = findMessageFiles(simpleCommands, cwd);
    const hasMessageFile = messageFiles.length > 0;
    if (!hasMessageFile)
        return;
    const hasManyParts = simpleCommands.length > 1;
    if (hasManyParts) {
        printDenyDecision("Run the commit alone, as one command, with nothing before or after it. For example: git -C <folder> commit -F <file>");
        return;
    }
    printSingleCommandDecision(messageFiles);
}

function printSingleCommandDecision(messageFiles: string[]): void {
    // // a "(cd x)" subshell hides which folder git reads the message file from
    // const hidesFolder = /\(\s*cd\b/.test(command);
    // const hasUnreadableFile = containsUnreadableFile(messageFiles, hidesFolder);
    const hasUnreadableFile = containsUnreadableFile(messageFiles);
    if (hasUnreadableFile) {
        printDenyDecision("The hook cannot read the commit message file. Write the message file first. Then commit in a separate command with a plain file path.");
        return;
    }
    const messageFilesHoldLine = containsCoAuthorLineInFiles(messageFiles);
    if (messageFilesHoldLine)
        printDenyDecision();
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const command: string = input.tool_input?.command ?? "";
    // const gitCommitPattern = /\bgit\b(\s+-[Cc]\s+\S+)*\s+commit\b/;
    // const runsGitCommit = gitCommitPattern.test(command);
    // if (!runsGitCommit)
    //     return;
    const runsGitMessageCommand = containsGitMessageCommand(command);
    if (!runsGitMessageCommand)
        return;
    // const newCommand = removeCoAuthorLines(command);
    // const isUnchanged = newCommand === command;
    // if (isUnchanged)
    //     return;
    // printCommandChange(input.tool_input, newCommand);
    // const coAuthorLinePattern = /(?<=^[ \t]*|["'])Co-Authored-By:/im;
    // const coAuthorLinePattern = /co-authored-by:/i;
    // const holdsCoAuthorLine = coAuthorLinePattern.test(command);
    // if (!holdsCoAuthorLine)
    //     return;
    // printDenyDecision();
    const commandHoldsLine = containsCoAuthorLine(command);
    if (commandHoldsLine) {
        printDenyDecision();
        return;
    }
    // deny from the command text first: a heredoc that writes the message file leaves no file to read yet
    // const messageFilesHoldLine = containsCoAuthorLineInFiles(findMessageFiles(command, input.cwd));
    // if (messageFilesHoldLine)
    //     printDenyDecision();
    printMessageFileDecision(command, input.cwd);
}

if (import.meta.main) {
    main();
}
