#!/usr/bin/env bun
import { mkdirSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { buildBackgroundTestScript, removeOldLogs } from "./blockNpmTestScripts.ts";
import { findTestRuns, isTypedTestRun } from "./blockNpmTestFind.ts";
import { containsTestRunnerWord } from "./blockNpmTestRunnerWords.ts";
import { addTestTimeLimit } from "./blockNpmTestTimeLimit.ts";
import { getSetting } from "../shared/settings.ts";

interface ToolInput {
    command?: string;
    code: string;
    language?: string;
}

interface HookInput {
    tool_name: string;
    tool_input?: ToolInput;
    cwd: string;
    settings?: Record<string, string>;
}


// // Starts one test run in the background and returns the text that tells Claude how to read it.

// Runs the typed command in the chat folder in the background. Returns how to read the log.
function spawnTypedCommand(command: string, chatFolder: string, logPath: string, killAfterSeconds: number): string {
    // the cd is inside the log redirect, so a deleted chat folder shows in the log
    const testCommand = `{ cd "$1" && bash -c "$2"; } > ${logPath} 2>&1`;
    // ponytail: kill -KILL 0 needs detached:true so this bash leads its own process group.
    spawn("bash", ["-c", buildBackgroundTestScript(testCommand, logPath, killAfterSeconds), "bash", chatFolder, addTestTimeLimit(command)], { cwd: "/", detached: true, stdio: "ignore" }).unref();
    return `the typed command ${command} runs in the background in ${chatFolder}.\nRun this command with a Bash timeout of 300000 to be notified when the test run is finished:\nbun ${import.meta.dirname}/monitorTestRun.ts ${logPath}\nThen read the log: ${logPath}`;
}


function isMultiPartTestCommand(command: string): boolean {
    // A command that holds any of these is more than one command, or sends its output elsewhere.
    const MULTI_PART_CHARACTERS = /[&|;\n(){}<>`]/;
    // a new line at the start or the end does not make a second command
    let isMultiPartCommand = MULTI_PART_CHARACTERS.test(command.trim());
    // text inside bash -c or eval is read again by a shell, so it can hold more commands
    if (!isMultiPartCommand)
        isMultiPartCommand = !isTypedTestRun(command);
    return isMultiPartCommand;
}

function containsFullSuiteRun(command: string): boolean {
    let runsFullSuite = false;
    for (const testRun of findTestRuns(command)) {
        const isFullSuite = testRun.file === undefined && testRun.isBunTest !== true;
        if (isFullSuite)
            runsFullSuite = true;
    }
    return runsFullSuite;
}

function spawnBlockedTestRun(input: HookInput, command: string): string {
    const logDir = getSetting(input, "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR");
    const killAfterSeconds = Number(getSetting(input, "CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS"));
    const logMaxAgeMs = Number(getSetting(input, "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS"));
    mkdirSync(logDir, { recursive: true });
    removeOldLogs(logDir, Date.now(), logMaxAgeMs);
    const now = Date.now();
    // two chats can start a run in the same millisecond
    const logPath = `${logDir}/${now}-${process.pid}.log`;
    let permissionDecisionReason = `Test runners are blocked. ${spawnTypedCommand(command, input.cwd, logPath, killAfterSeconds)}`;
    const runsFullSuite = containsFullSuiteRun(command);
    if (runsFullSuite)
        permissionDecisionReason += "\n\nTo run one test file, name it: bun test path/to/file.test.ts";
    return permissionDecisionReason;
}

function getTypedRunDenyReason(input: HookInput, command: string): string {
    const isMultiPartCommand = isMultiPartTestCommand(command);
    if (isMultiPartCommand) {
        return "Run the test command alone, as a single command: no cd, &&, ;, pipes or redirects. Give the folder to the runner, for example `bun --cwd=<folder> test` or `npm --prefix <folder> test`.";
    }
    else {
        return spawnBlockedTestRun(input, command);
    }
}

function getShellDenyReason(input: HookInput, command: string): string | undefined {
    const isTryingToRunTest = findTestRuns(command).length > 0;

    if (isTryingToRunTest)
        return getTypedRunDenyReason(input, command);
    return undefined;
}

function getOtherLanguageDenyReason(code: string): string | undefined {
    const holdsRunner = containsTestRunnerWord(code);
    if (holdsRunner)
        return "Run tests with the Bash tool, as a single command.";
    return undefined;
}

function getDenyReason(input: HookInput): string | undefined {
    let command = input.tool_input?.command ?? "";
    let isOtherLanguage = false;
    if (input.tool_name === "mcp__plugin_context-mode_context-mode__ctx_execute") {
        if (input.tool_input!.language === "shell")
            command = input.tool_input!.code;
        else
            isOtherLanguage = true;
    }
    if (isOtherLanguage)
        return getOtherLanguageDenyReason(input.tool_input!.code);
    return getShellDenyReason(input, command);
}

function main(): void {
    const input: HookInput = JSON.parse(readFileSync(0, "utf8"));
    const permissionDecisionReason = getDenyReason(input);
    if (permissionDecisionReason !== undefined) {
        console.log(
            JSON.stringify({
                hookSpecificOutput: {
                    hookEventName: "PreToolUse",
                    permissionDecision: "deny",
                    permissionDecisionReason,
                },
            }),
        );
    }
}

if (import.meta.main) {
    main();
}
