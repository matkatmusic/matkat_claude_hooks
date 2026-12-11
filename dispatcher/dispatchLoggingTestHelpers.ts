// test-helpers
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHooks } from "./executeHooks.ts";
import { type HookEntry } from "../shared/settings.ts";

export function executeHookAndGetLogRoot(scriptText: string, hookName: string): string {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/.git`);
    writeFileSync(`${dir}/${hookName}.mjs`, scriptText);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/${hookName}.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled: false, enablements: { [hookName]: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    return dir;
}

export function executeHookWithDebugSetting(debugLoggingEnabled: boolean): string {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    mkdirSync(`${dir}/.git`);
    writeFileSync(`${dir}/echo.mjs`, `process.stdout.write("hello"); process.stderr.write("warn");`);
    const hooks: HookEntry[] = [{ event: "Stop", command: ["node", `${dir}/echo.mjs`] }];
    const settings = { defaults: { debugLoggingEnabled, enablements: { echo: { Stop: true } }, values: {}, hooks: [] }, user: { enablements: {}, values: {}, hooks: [] }, dispatcherDir: dir };
    executeHooks({ hook_event_name: "Stop", session_id: "sess-1", cwd: dir }, hooks, settings);
    return dir;
}
