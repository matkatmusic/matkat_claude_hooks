// test-helpers
import { writeFileSync } from "node:fs";
import type { executeHooks } from "./executeHooks.ts";
import type { HookEntry } from "../shared/settings.ts";

export function writeJsonOutputScript(scriptPath: string, output: object): void {
    writeFileSync(scriptPath, `console.log(JSON.stringify(${JSON.stringify(output)}));`);
}

export function createHooks(event: string, dir: string, names: string[]): HookEntry[] {
    const hooks: HookEntry[] = [];
    for (const name of names)
        hooks.push({ event, command: ["node", `${dir}/${name}.mjs`] });
    return hooks;
}

export function createSettings(event: string, dir: string, names: string[]): Parameters<typeof executeHooks>[2] {
    const enablements: Record<string, Record<string, boolean>> = {};
    for (const name of names)
        enablements[name] = { [event]: true };
    return { defaults: { debugLoggingEnabled: false, enablements, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
}
