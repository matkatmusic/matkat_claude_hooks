#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";

function getSetupScript() {
    return resolve(import.meta.dirname, "../worktreeSetup/newWorktree.sh");
}

function getWorktreeAddPattern() {
    return /\bgit\b(\s+-C\s+\S+)?\s+worktree\s+add\b/;
}

interface WorktreeAddCall { repoFolder: string; branch: string }

interface ShellWordState { words: string[]; word: string; quote: string }

interface WorktreeAddArguments { branch: string; positionals: string[] }

function pushWordIfNotEmpty(state: ShellWordState): void {
    if (state.word !== "")
        state.words.push(state.word);
    state.word = "";
}

function applyCharacterInsideQuote(state: ShellWordState, character: string): void {
    if (character === state.quote)
        state.quote = "";
    else
        state.word += character;
}

function applyCharacterOutsideQuote(state: ShellWordState, character: string): void {
    const isOpeningQuote = character === "'" || character === "\"";
    const isSpace = /\s/.test(character);
    if (isOpeningQuote)
        state.quote = character;
    else if (isSpace)
        pushWordIfNotEmpty(state);
    else
        state.word += character;
}

function splitShellWords(command: string): string[] {
    const state: ShellWordState = { words: [], word: "", quote: "" };
    for (const character of command) {
        if (state.quote !== "")
            applyCharacterInsideQuote(state, character);
        else
            applyCharacterOutsideQuote(state, character);
    }
    pushWordIfNotEmpty(state);
    return state.words;
}

function pushPositionalIfNotOption(positionals: string[], word: string): void {
    const isOption = word.startsWith("-");
    if (!isOption)
        positionals.push(word);
}

function parseWorktreeAddArguments(words: string[], startIndex: number): WorktreeAddArguments {
    let branch = "";
    const positionals: string[] = [];
    for (let index = startIndex; index < words.length; index++) {
        const word = words[index];
        const takesBranch = word === "-b" || word === "-B";
        if (takesBranch) {
            index++;
            branch = words[index];
        }
        else
            pushPositionalIfNotOption(positionals, word);
    }
    return { branch, positionals };
}

// Returns undefined when the command is not one plain call the setup script can replace.
function parseWorktreeAddCall(command: string, cwd: string): WorktreeAddCall | undefined {
    const joinsCommands = /[&;|\n]/.test(command);
    if (joinsCommands)
        return undefined;
    const words = splitShellWords(command);
    const gitIndex = words.indexOf("git");
    const usesDashC = words[gitIndex + 1] === "-C";
    const repoFolder = usesDashC ? resolve(cwd, words[gitIndex + 2]) : cwd;
    const argumentsIndex = gitIndex + (usesDashC ? 5 : 3);
    const { branch, positionals } = parseWorktreeAddArguments(words, argumentsIndex);
    if (positionals.length !== 1)
        return undefined;
    return { repoFolder, branch: branch === "" ? basename(positionals[0]) : branch };
}

function buildAllowOutput(toolInput: object, call: WorktreeAddCall) {
    const setupScript = getSetupScript();
    return {
        hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "allow",
            permissionDecisionReason: `The command was swapped for the setup script ${setupScript}. The worktree path is printed on stdout.`,
            updatedInput: { ...toolInput, command: `${setupScript} '${call.repoFolder}' '${call.branch}'` },
        },
    };
}

function buildDenyOutput() {
    return {
        hookSpecificOutput: {
            hookEventName: "PreToolUse",
            permissionDecision: "deny",
            permissionDecisionReason: `Make worktrees only with the setup script: ${getSetupScript()} <repo folder> <branch>. It fills the submodules, copies settings, and installs packages.`,
        },
    };
}

function main() {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const command: string = input.tool_input?.command ?? "";
    const runsWorktreeAdd = getWorktreeAddPattern().test(command);
    if (!runsWorktreeAdd)
        process.exit(0);
    const call = parseWorktreeAddCall(command, input.cwd);
    const hasCall = call !== undefined;
    if (hasCall)
        console.log(JSON.stringify(buildAllowOutput(input.tool_input, call)));
    else
        console.log(JSON.stringify(buildDenyOutput()));
}

if (import.meta.main) {
    main();
}
