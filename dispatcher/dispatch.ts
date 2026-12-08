#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { buildHookOutput } from "./output.ts";
import { executeHooks } from "./executeHooks.ts";
import { readSettings, getHooks, getDispatcherDirectory, type HookEntry } from "../shared/settings.ts";
export { executeHooks, type HookEntry, buildHookOutput };

function extractSystemMessage(result: string): string {
    if (result === "")
        return "";
    const parsedResult = JSON.parse(result);
    return parsedResult.systemMessage ?? "";
}

function blockSessionEndOnSystemMessage(hookEventName: string, result: string): void {
    const isSessionEnd = hookEventName === "SessionEnd";
    const systemMessage = extractSystemMessage(result);
    if (isSessionEnd) {
        if (systemMessage) {
            console.error(systemMessage);
            process.exit(2);
        }
    }
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const settings = readSettings(getDispatcherDirectory());
    const result = executeHooks(input, getHooks(settings), settings);
    blockSessionEndOnSystemMessage(input.hook_event_name, result);
    if (result)
        console.log(result);
    process.exit(0);
}

if (import.meta.main) {
    main();
}
