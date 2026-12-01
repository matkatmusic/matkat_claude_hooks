#!/usr/bin/env bun
// import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { mkdirSync, readFileSync } from "node:fs";
// import { resolve } from "node:path";
import { spawn } from "node:child_process";
// import { buildBackgroundTestScript, buildInitialPass, isNodeProject, removeOldLogs } from "./blockNpmTestScripts.ts";
// import { buildBackgroundTestScript, buildInitialPass, removeOldLogs } from "./blockNpmTestScripts.ts";
import { buildBackgroundTestScript, removeOldLogs } from "./blockNpmTestScripts.ts";
// import { findTestRuns } from "./blockNpmTestFind.ts";
// import { containsPackageScriptTestRun, containsTestRunnerWord, findTestRuns, isTypedTestRun } from "./blockNpmTestFind.ts";
// import { containsPackageScriptTestRun, containsTestRunnerWord, findTestRuns, isRunner, isTypedTestRun, readTypedPackageScript } from "./blockNpmTestFind.ts";
// import { splitSimpleCommands } from "./blockNpmTestSplit.ts";
import { containsTestRunnerWord, findTestRuns, isTypedTestRun } from "./blockNpmTestFind.ts";
// import { isSafeTestCommand } from "./blockNpmTestSafe.ts";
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

// type FoundTestRun = ReturnType<typeof findTestRuns>[number];

// // Starts one test run in the background and returns the text that tells Claude how to read it.
// function spawnTestRun(testRun: FoundTestRun, cwd: string, logPath: string, killAfterSeconds: number, testTimeoutMs: string): string {
//   const env = { ...process.env, ...testRun.env };
//   const testFile = testRun.file;
//   const hasTestFile = testFile !== undefined;
//   const isBunTest = testRun.isBunTest === true;
//   const typedRunnerWords = testRun.runnerWords;
//   const keepsTypedRunner = typedRunnerWords !== undefined;
//   // const runsWithoutNpmTest = hasTestFile || isBunTest;
//   const runsWithoutNpmTest = true;
//   if (runsWithoutNpmTest) {
//
//     const extraArgs = testRun.extraArgs ?? [];
//     let testArgs = hasTestFile ? [...extraArgs, testFile] : extraArgs;
//     let runnerName = "node --test";
//     let testCommand = `node --test --test-timeout=${testTimeoutMs} "$@" > ${logPath} 2>&1`;
//     if (isBunTest) {
//       runnerName = "bun test";
//       testCommand = `bun test --timeout=${testTimeoutMs} "$@" > ${logPath} 2>&1`;
//     }
//     if (keepsTypedRunner) {
//       runnerName = "the typed command";
//       testArgs = typedRunnerWords;
//       testCommand = `"$@" > ${logPath} 2>&1`;
//     }
//     // A process cannot start in a missing folder, so a failing cd from "/" puts the error in the log.
//     let spawnFolder = cwd;
//     let spawnArgs = testArgs;
//     const cwdExists = existsSync(cwd);
//     if (!cwdExists) {
//       spawnFolder = "/";
//       spawnArgs = [cwd];
//       testCommand = `cd "$1" > ${logPath} 2>&1`;
//     }
//     // ponytail: kill -KILL 0 needs detached:true so this bash leads its own process group.
//     // spawn("bash", ["-c", buildBackgroundTestScript(testCommand, logPath, killAfterSeconds), "bash", ...testArgs], { cwd, env, detached: true, stdio: "ignore" }).unref();
//     spawn("bash", ["-c", buildBackgroundTestScript(testCommand, logPath, killAfterSeconds), "bash", ...spawnArgs], { cwd: spawnFolder, env, detached: true, stdio: "ignore" }).unref();
//     return `${runnerName} ${testArgs.join(" ")} runs in the background in ${cwd}.\nRun this command with a Bash timeout of 300000 to be notified when the test run is finished:\nbun ${import.meta.dirname}/monitorTestRun.ts ${logPath}\nThen read the log: ${logPath}`;
//   }
//
//   spawn("bash", ["-c", buildBackgroundTestScript(buildInitialPass(logPath), logPath, killAfterSeconds)], { cwd, env, detached: true, stdio: "ignore" }).unref();
//   return `The Full Suite Testing command runs in the background in ${cwd}.\nRun this command with a Bash timeout of 300000 to be notified when the test run is finished:\nbun ${import.meta.dirname}/monitorTestRun.ts ${logPath}\nThen read the log: ${logPath}`;
// }

// Runs the whole typed command from the chat folder in the background and returns the text that tells Claude how to read it.
function spawnTypedCommand(command: string, chatFolder: string, logPath: string, killAfterSeconds: number): string {
    // the cd is inside the log redirect, so a deleted chat folder shows in the log
    const testCommand = `{ cd "$1" && bash -c "$2"; } > ${logPath} 2>&1`;
    // ponytail: kill -KILL 0 needs detached:true so this bash leads its own process group.
    spawn("bash", ["-c", buildBackgroundTestScript(testCommand, logPath, killAfterSeconds), "bash", chatFolder, command], { cwd: "/", detached: true, stdio: "ignore" }).unref();
    return `the typed command ${command} runs in the background in ${chatFolder}.\nRun this command with a Bash timeout of 300000 to be notified when the test run is finished:\nbun ${import.meta.dirname}/monitorTestRun.ts ${logPath}\nThen read the log: ${logPath}`;
}

// function isSingleTestCommand(scriptText: string): boolean {
//   const isMultiPart = MULTI_PART_CHARACTERS.test(scriptText.trim());
//   if (isMultiPart)
//     return false;
//   return isRunner(splitSimpleCommands(scriptText)[0] ?? []);
// }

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
    // const testTimeoutMs = getSetting(input, "CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS");
    const logMaxAgeMs = Number(getSetting(input, "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS"));
    mkdirSync(logDir, { recursive: true });
    removeOldLogs(logDir, Date.now(), logMaxAgeMs);
    const now = Date.now();
    // const reasons: string[] = [];
    // for (let i = 0; i < testRuns.length; i++) {
    //   const logPath = `${logDir}/${now}-${i}.log`;
    //   reasons.push(spawnTestRun(testRuns[i], cwds[i], logPath, killAfterSeconds, testTimeoutMs));
    // }
    // let permissionDecisionReason = `Test runners are blocked. ${reasons.join("\n\n")}`;
    // const logPath = `${logDir}/${now}-0.log`;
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
    // let isUnsafeScript = false;
    // let scriptText = "";
    // if (!isMultiPartCommand) {
    //   scriptText = readTypedPackageScript(command, input.cwd);
    //   // a missing script runs nothing: the package manager reports it in the log
    //   const runsScript = scriptText !== "";
    //   if (runsScript)
    //     isUnsafeScript = !isSingleTestCommand(scriptText);
    // }
    if (isMultiPartCommand) {
        // permissionDecisionReason = "Run the test command alone, as a single command: no cd, &&, ;, pipes or redirects. Run cd as its own call first.";
        return "Run the test command alone, as a single command: no cd, &&, ;, pipes or redirects. Give the folder to the runner, for example `bun --cwd=<folder> test` or `npm --prefix <folder> test`.";
    }
    // else if (isUnsafeScript) {
    //   permissionDecisionReason = `Test runners are blocked. Nothing ran. The package.json script is not a single test command: ${scriptText}\nRun the test command directly, as a single command.`;
    // }
    else {
        return spawnBlockedTestRun(input, command);
    }
}

function getShellDenyReason(input: HookInput, command: string): string | undefined {
    // let permissionDecisionReason: string | undefined;
    // let isTryingToRunTest = false;
    const isTryingToRunTest = findTestRuns(command).length > 0;
    // if (!isTryingToRunTest)
    //   isTryingToRunTest = containsPackageScriptTestRun(command, input.cwd);
    // const isInNodeProject = isNodeProject(input.cwd);
    // if (!isInNodeProject)
    //   process.exit(0);
    // const testRuns = findTestRuns(command);
    // if (testRuns.length === 0)
    //   process.exit(0);
    // const cwds: string[] = [];
    // for (const testRun of testRuns) {
    //   const cwd = resolve(input.cwd, testRun.cwd ?? ".");
    //   cwds.push(cwd);
    // }
    // // A missing folder may be made by an earlier step of this command, so the command runs as typed.
    // for (const cwd of cwds) {
    //   const cwdExists = existsSync(cwd);
    //   if (cwdExists === false)
    //     process.exit(0);
    // }
    // const nodeTestRuns: FoundTestRun[] = [];
    // const nodeCwds: string[] = [];
    // for (let i = 0; i < testRuns.length; i++) {
    //   const isInNodeProject = isNodeProject(cwds[i]);
    //   if (isInNodeProject) {
    //     nodeTestRuns.push(testRuns[i]);
    //     nodeCwds.push(cwds[i]);
    //   }
    // }
    // if (nodeTestRuns.length === 0)
    //   process.exit(0);

    // let permissionDecisionReason = "Test runners are blocked. Nothing ran. Run the tests alone: use only cd, mkdir, and test commands, joined with && or ;. Do not use $(...), pipes, or file redirects (2>&1 is allowed).";
    // const isSafe = isSafeTestCommand(command);
    // if (isSafe) {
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
    // const command = input.tool_input?.command ?? "";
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
