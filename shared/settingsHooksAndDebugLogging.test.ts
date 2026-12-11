#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { isEnabled, isDebugLoggingEnabled, getHooks, readSettings } from "./settings.ts";
import { createDir, getDefaults } from "./settingsTestHelpers.ts";

test("getHooks resolves a relative script path against the dispatcher folder", () => {
    const dir = mkdtempSync(`${tmpdir()}/settings-`);
    const hooks = [
        { event: "Stop", command: ["node", "../a/a.ts"], timeout: 5 },
        { event: "Stop", command: ["node", "/abs/b.ts"] },
    ];
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify({ ...getDefaults(), hooks }));
    const resolved = getHooks(readSettings(dir));
    assert.deepEqual(resolved, [
        { event: "Stop", command: ["node", resolve(dir, "../a/a.ts")], timeout: 5 },
        { event: "Stop", command: ["node", "/abs/b.ts"] },
    ]);
});

test("user hooks are appended after the default hooks", () => {
    const dir = createDir({ enablements: {}, values: {}, hooks: [{ event: "Stop", command: ["node", "../u/u.ts"] }] });
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify({ ...getDefaults(), hooks: [{ event: "Stop", command: ["node", "../a/a.ts"] }] }));
    const resolved = getHooks(readSettings(dir));
    assert.deepEqual(resolved, [
        { event: "Stop", command: ["node", resolve(dir, "../a/a.ts")] },
        { event: "Stop", command: ["node", resolve(dir, "../u/u.ts")] },
    ]);
});

test("a user-only hook name with its own enablement does not throw", () => {
    const dir = createDir({
        enablements: { mine: { Stop: true } },
        values: { mine: { MINE_KEY: "x" } },
        hooks: [{ event: "Stop", command: ["node", "../mine/mine.ts"] }],
    });
    const settings = readSettings(dir);
    assert.equal(isEnabled(settings, "mine", "Stop"), true);
});

test("debugLoggingEnabled comes from dispatch.json when the user file leaves it out", () => {
    const dir = createDir({ enablements: {}, values: {} });
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify({ ...getDefaults(), debugLoggingEnabled: true }));
    assert.equal(isDebugLoggingEnabled(readSettings(dir)), true);
});

test("a user debugLoggingEnabled of false wins over a default of true", () => {
    const dir = createDir({ enablements: {}, values: {}, debugLoggingEnabled: false });
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify({ ...getDefaults(), debugLoggingEnabled: true }));
    assert.equal(isDebugLoggingEnabled(readSettings(dir)), false);
});

test("a user debugLoggingEnabled of true wins over a default of false", () => {
    const dir = createDir({ enablements: {}, values: {}, debugLoggingEnabled: true });
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify({ ...getDefaults(), debugLoggingEnabled: false }));
    assert.equal(isDebugLoggingEnabled(readSettings(dir)), true);
});

test("a missing debugLoggingEnabled in both files throws and names the key", () => {
    const settings = readSettings(createDir({ enablements: {}, values: {} }));
    function getMissingDebugLogging() {
        isDebugLoggingEnabled(settings);
    }
    assert.throws(getMissingDebugLogging, /debugLoggingEnabled/);
});

test("dispatch.json has a boolean debugLoggingEnabled, set to false", () => {
    const defaults = JSON.parse(readFileSync(`${import.meta.dirname}/../dispatcher/dispatch.json`, "utf8"));
    assert.equal(defaults.debugLoggingEnabled, false);
});
