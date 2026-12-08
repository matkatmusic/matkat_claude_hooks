#!/usr/bin/env bun
import { existsSync, readFileSync } from "node:fs";
import { splitSimpleCommands } from "../block-npm-test/blockNpmTestSplit.ts";
import { containsGitMessageCommand, findMessageFiles } from "./gitMessageCommand.ts";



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

function containsCoAuthorLineInFiles(files: string[]): boolean {
    for (let i = 0; i < files.length; i++) {
        const fileHoldsLine = containsCoAuthorLine(readFileSync(files[i], "utf8"));
        if (fileHoldsLine)
            return true;
    }
    return false;
}

function containsUnreadableFile(files: string[]): boolean {
    for (let i = 0; i < files.length; i++) {
        const isMissing = !existsSync(files[i]);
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
    const runsGitMessageCommand = containsGitMessageCommand(command);
    if (!runsGitMessageCommand)
        return;
    const commandHoldsLine = containsCoAuthorLine(command);
    if (commandHoldsLine) {
        printDenyDecision();
        return;
    }
    // deny from the command text first: a heredoc that writes the message file leaves no file to read yet
    printMessageFileDecision(command, input.cwd);
}

if (import.meta.main) {
    main();
}
