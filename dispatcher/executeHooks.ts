import { existsSync } from "node:fs";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { basename, extname } from "node:path";
import { buildHookOutput } from "./output.ts";
import { collectExitStatus, collectStdout, type HookInput, type HookRunState } from "./collectHookOutput.ts";
import { isEnabled, isDebugLoggingEnabled, getValues, type HookEntry, type Settings } from "../shared/settings.ts";
import { logHookFailure, logDispatchedHook } from "../shared/hookLog.ts";
// Runs the hooks in the list for one event and merges their outputs.

interface DispatcherSettings {
    defaults: Settings;
    user: Settings;
    dispatcherDir: string;
}

function createHookRunState(input: HookInput): HookRunState {
    return {
        currentInput: input,
        updatedInput: undefined,
        rank: "none",
        continueFalse: false,
        reasons: [],
        askReasons: [],
        contexts: [],
        systemMessages: [],
    };
}

function getHookName(hook: HookEntry): string {
    const scriptPath = hook.command[hook.command.length - 1];
    return basename(scriptPath, extname(scriptPath));
}

function isStopHooksSkipped(input: HookInput, settings: DispatcherSettings): boolean {
    const isStopEvent = input.hook_event_name === "Stop" || input.hook_event_name === "SubagentStop";
    const hasStopHooksOffMarker = existsSync(`${settings.dispatcherDir}/stop-hooks-off/${input.session_id}`);
    return isStopEvent && hasStopHooksOffMarker;
}

function shouldRunHook(hook: HookEntry, currentInput: HookInput, settings: DispatcherSettings, skipStopHooks: boolean): boolean {
    const isSameEvent = hook.event === currentInput.hook_event_name;
    if (!isSameEvent)
        return false;
    if (skipStopHooks)
        return false;
    const hookEnabled = isEnabled(settings, getHookName(hook), currentInput.hook_event_name);
    if (!hookEnabled)
        return false;
    if (hook.matcher === undefined)
        return true;
    return new RegExp(hook.matcher).test(currentInput.tool_name ?? "");
}

function getHookWorkingFolder(input: HookInput): string {
    const sessionDirectoryExists = existsSync(input.cwd);
    if (sessionDirectoryExists)
        return input.cwd;
    return process.env.HOME as string;
}

function addDeletedFolderMessage(hook: HookEntry, input: HookInput, state: HookRunState): void {
    const sessionDirectoryExists = existsSync(input.cwd);
    if (sessionDirectoryExists)
        return;
    const hookName = basename(hook.command[hook.command.length - 1]);
    const home = process.env.HOME;
    state.systemMessages.push(`\nhook ${hookName} errored! \n\nThe hook ran from this folder instead:\n${home} \nThe following session directory was deleted:\n${input.cwd}`);
}

function spawnHookProcess(hook: HookEntry, hookInput: object, cwd: string): SpawnSyncReturns<string> {
    const timeoutSeconds = hook.timeout ?? 60;
    return spawnSync(hook.command[0], hook.command.slice(1), {
        input: JSON.stringify(hookInput),
        encoding: "utf8",
        timeout: timeoutSeconds * 1000,
        env: process.env,
        cwd,
    });
}

function logHookResult(input: HookInput, hookInput: object, name: string, cwd: string, result: SpawnSyncReturns<string>, settings: DispatcherSettings): void {
    const sessionId = input.session_id as string;
    const event = input.hook_event_name;
    logHookFailure({ root: cwd, hookName: name, sessionId, event, result });
    const isDebugLogging = isDebugLoggingEnabled(settings);
    if (isDebugLogging)
        logDispatchedHook({ root: cwd, hookName: name, sessionId, event, input: hookInput, result });
}

function runHook(hook: HookEntry, input: HookInput, state: HookRunState, settings: DispatcherSettings): void {
    const name = getHookName(hook);
    const cwd = getHookWorkingFolder(input);
    addDeletedFolderMessage(hook, input, state);
    const hookInput = { ...state.currentInput, settings: getValues(settings, name) };
    const result = spawnHookProcess(hook, hookInput, cwd);
    logHookResult(input, hookInput, name, cwd, result, settings);
    if (result.error) {
        console.error(`hook spawn failed, cwd: ${input.cwd}`);
        throw result.error;
    }
    collectExitStatus(hook, result, state);
    collectStdout(result.stdout.trim(), state);
}

export function executeHooks(input: HookInput, hooks: HookEntry[], settings: DispatcherSettings): string {
    const state = createHookRunState(input);
    const skipStopHooks = isStopHooksSkipped(input, settings);
    for (const hook of hooks) {
        const shouldRun = shouldRunHook(hook, state.currentInput, settings, skipStopHooks);
        if (shouldRun)
            runHook(hook, input, state, settings);
    }
    return buildHookOutput(input.hook_event_name, state.reasons, state.askReasons, state.contexts, state.systemMessages, state.rank, state.updatedInput, state.continueFalse);
}
