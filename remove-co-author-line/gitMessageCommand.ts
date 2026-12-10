import { resolve } from "node:path";

function getMessageSubcommands(): string[] {
    return ["commit-tree", "commit", "merge", "tag", "cherry-pick", "revert", "notes"];
}

function getGlobalFlagsWithValue(): string[] {
    return ["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--config-env"];
}

export function containsGitMessageCommand(command: string): boolean {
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

export function findMessageFiles(simpleCommands: string[][], cwd: string): string[] {
    const messageFiles: string[] = [];
    for (let i = 0; i < simpleCommands.length; i++) {
        const words = simpleCommands[i];
        const runsGit = words.includes("git");
        if (runsGit)
            messageFiles.push(...findGitMessageFiles(words, cwd));
    }
    return messageFiles;
}
