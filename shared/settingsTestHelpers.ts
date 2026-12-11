// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

export function getDefaults() {
    return {
        enablements: { alpha: { Stop: true, PreToolUse: false }, beta: { Stop: false } },
        values: { shared: { SHARED_KEY: "shared-default", OTHER: "other" }, alpha: { ALPHA_KEY: "alpha-default" }, beta: {} },
    };
}

export function createDir(user?: object): string {
    const dir = mkdtempSync(`${tmpdir()}/settings-`);
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify(getDefaults()));
    if (user !== undefined)
        writeFileSync(`${dir}/user-dispatch.json`, JSON.stringify(user));
    return dir;
}
