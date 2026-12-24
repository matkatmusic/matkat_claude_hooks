// The words and commands that rename exported functions. The loop and the walker share them.
export interface RenameJobEntry {
    path: string;
    functionName: string;
    newName?: string;
}

function formatShellText(value: string): string {
    return `'${value.replaceAll("'", "'\\''")}'`;
}

// A command with no new name ends with NEW_NAME: the helper picks the name.
export function buildRenameCommandLine(skillFolder: string, repoRoot: string, path: string, functionName: string, newName: string | undefined): string {
    const newNameText = newName === undefined ? "NEW_NAME" : formatShellText(newName);
    return `bun --cwd=${formatShellText(repoRoot)} "${skillFolder}/renameExportedFunction.ts" ${formatShellText(path)} ${formatShellText(functionName)} ${newNameText}`;
}

function listWordLinesBeforeCommands(skillFolder: string, repoRoot: string): string[] {
    return [
        `Run these commands from ${repoRoot}, one at a time, in this order. Two runs at the same time can overwrite each other.`,
        `A command that ends with NEW_NAME has no name yet. Do not run it as it is. Read the function, pick a name that starts with a verb of FUNCTION_VERBS, and write it in place of NEW_NAME. The list is in ${skillFolder}/../../debt-ratchet/eslint.config.js.`,
        "After the verb, use only letters and digits, and start each new word with a capital letter. One lowercase prefix with one underscore can come first, like tmux_createNewPane.",
        "Run the commands of a file before you split that file: after a split the file of a command can no longer hold the function.",
    ];
}

function listWordLinesAfterCommands(): string[] {
    return [
        "When the program refuses the new name, pick a different name and run the program again.",
        "When a command fails, rename the function by hand before you run the next command. Change the name in its file and in each file that imports or uses the old name. Find these files with `rg` in the repo.",
        "In a hand rename, change log text and test names too.",
        // "The program renames an exported function of a .ts file and a function at the top level of a .py file. It stops with an error for a method, a function inside another function, and a function that is not exported. Rename these by hand, as in the line above.",
        "The program renames a function or method at any level of a .ts or .py file.",
        "A command prints a line for each place that it cannot change. Update each of these places.",
        "A command on a .py file does not follow getattr, strings, importlib or entry points. Search for each old name of a .py function with `rg` and update each use.",
        // "Never rename a Python function that starts with test_ in a test file. Never rename a name that starts and ends with two underscores.",
        "Give a Python function that starts with test_ in a test file no rename command and no new name because of the function name rule: a debt item that asks for a new test name is still done by hand. Never rename a name that starts and ends with two underscores.",
    ];
}

export function buildRenameWordLines(skillFolder: string, repoRoot: string): { before: string[]; after: string[] } {
    return { before: listWordLinesBeforeCommands(skillFolder, repoRoot), after: listWordLinesAfterCommands() };
}

export function buildRenameJobLines(skillFolder: string, repoRoot: string, entries: RenameJobEntry[]): string[] {
    const words = buildRenameWordLines(skillFolder, repoRoot);
    const commandLines: string[] = [];
    for (const entry of entries)
        commandLines.push(buildRenameCommandLine(skillFolder, repoRoot, entry.path, entry.functionName, entry.newName));
    return [...words.before, ...commandLines, ...words.after];
}
