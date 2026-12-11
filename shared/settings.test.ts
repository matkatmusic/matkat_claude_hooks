#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { isEnabled, getValues, getSetting, readSettings } from "./settings.ts";
import { createDir } from "./settingsTestHelpers.ts";

test("default only: values and enablements come from dispatch.json", () => {
    const settings = readSettings(createDir());
    assert.equal(isEnabled(settings, "alpha", "Stop"), true);
    assert.equal(isEnabled(settings, "alpha", "PreToolUse"), false);
    assert.deepEqual(getValues(settings, "alpha"), { SHARED_KEY: "shared-default", OTHER: "other", ALPHA_KEY: "alpha-default" });
});

test("user override wins over the default", () => {
    const settings = readSettings(createDir({ enablements: { alpha: { Stop: false } }, values: { alpha: { ALPHA_KEY: "alpha-user" } } }));
    assert.equal(isEnabled(settings, "alpha", "Stop"), false);
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], "alpha-user");
});

test("a name with no values falls back to shared", () => {
    const settings = readSettings(createDir({ enablements: {}, values: { shared: { SHARED_KEY: "shared-user" } } }));
    assert.deepEqual(getValues(settings, "beta"), { SHARED_KEY: "shared-user", OTHER: "other" });
});

test("an unknown name in user enablements throws", () => {
    const dir = createDir({ enablements: { ghost: { Stop: true } }, values: {} });
    function readSettingsOfDir() {
        readSettings(dir);
    }
    assert.throws(readSettingsOfDir, /ghost/);
});

test("an unknown name in user values throws", () => {
    const dir = createDir({ enablements: {}, values: { phantom: { A: "b" } } });
    function readSettingsOfDir() {
        readSettings(dir);
    }
    assert.throws(readSettingsOfDir, /phantom/);
});

test("a missing enablement throws and names the hook and event", () => {
    const settings = readSettings(createDir());
    function getMissingEnablement() {
        isEnabled(settings, "alpha", "SessionEnd");
    }
    assert.throws(getMissingEnablement, /alpha.*SessionEnd/);
});

test("getSetting: a present key returns its value", () => {
    assert.equal(getSetting({ settings: { A_KEY: "a-value" } }, "A_KEY"), "a-value");
});

test("getSetting: a missing key throws and names the key", () => {
    function getSettingWithOtherKeyOnly() {
        getSetting({ settings: { A_KEY: "a-value" } }, "B_KEY");
    }
    function getSettingWithNoSettings() {
        getSetting({}, "B_KEY");
    }
    assert.throws(getSettingWithOtherKeyOnly, /B_KEY/);
    assert.throws(getSettingWithNoSettings, /B_KEY/);
});

test("a value that starts with ../ resolves from the dispatcher folder", () => {
    const dispatcherDir = `${import.meta.dirname}/../dispatcher`;
    const settings = readSettings(createDir({ enablements: {}, values: { alpha: { ALPHA_KEY: "../plan-file-reminder/planning.md" } } }));
    settings.dispatcherDir = dispatcherDir;
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], resolve(`${import.meta.dirname}/..`, "plan-file-reminder/planning.md"));
});

test("a value that is an array of strings is joined with line breaks", () => {
    // Scenario: an array value reaches the caller as one string. Step 1: a user file sets an array.
    const settings = readSettings(createDir({ enablements: {}, values: { alpha: { ALPHA_KEY: ["line one", "line two"] } } }));
    // Step 2: getValues returns one string with a line break between the two lines.
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], "line one\nline two");
});

test("a value that starts with ~/ gets the home folder", () => {
    const settings = readSettings(createDir({ enablements: {}, values: { alpha: { ALPHA_KEY: "~/some/dir" } } }));
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], `${homedir()}/some/dir`);
});
