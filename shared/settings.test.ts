#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { resolve } from "node:path";
import { isEnabled, getValues, getSetting, readSettings } from "./settings.ts";

function getDefaults() {
    return {
        enablements: { alpha: { Stop: true, PreToolUse: false }, beta: { Stop: false } },
        values: { shared: { SHARED_KEY: "shared-default", OTHER: "other" }, alpha: { ALPHA_KEY: "alpha-default" }, beta: {} },
    };
}

function createDir(user?: object): string {
    const dir = mkdtempSync(`${tmpdir()}/settings-`);
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify(getDefaults()));
    if (user !== undefined)
        writeFileSync(`${dir}/user-dispatch.json`, JSON.stringify(user));
    return dir;
}

function assertDefaultOnlyValuesAndEnablementsComeFromDispatchJson() {
    const settings = readSettings(createDir());
    assert.equal(isEnabled(settings, "alpha", "Stop"), true);
    assert.equal(isEnabled(settings, "alpha", "PreToolUse"), false);
    assert.deepEqual(getValues(settings, "alpha"), { SHARED_KEY: "shared-default", OTHER: "other", ALPHA_KEY: "alpha-default" });
}

function assertUserOverrideWinsOverTheDefault() {
    const settings = readSettings(createDir({ enablements: { alpha: { Stop: false } }, values: { alpha: { ALPHA_KEY: "alpha-user" } } }));
    assert.equal(isEnabled(settings, "alpha", "Stop"), false);
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], "alpha-user");
}

function assertNameWithNoValuesFallsBackToShared() {
    const settings = readSettings(createDir({ enablements: {}, values: { shared: { SHARED_KEY: "shared-user" } } }));
    assert.deepEqual(getValues(settings, "beta"), { SHARED_KEY: "shared-user", OTHER: "other" });
}

function assertUnknownNameInUserEnablementsThrows() {
    const dir = createDir({ enablements: { ghost: { Stop: true } }, values: {} });
    function readSettingsOfDir() {
        readSettings(dir);
    }
    assert.throws(readSettingsOfDir, /ghost/);
}

function assertUnknownNameInUserValuesThrows() {
    const dir = createDir({ enablements: {}, values: { phantom: { A: "b" } } });
    function readSettingsOfDir() {
        readSettings(dir);
    }
    assert.throws(readSettingsOfDir, /phantom/);
}

function assertMissingEnablementThrowsAndNamesHookAndEvent() {
    const settings = readSettings(createDir());
    function getMissingEnablement() {
        isEnabled(settings, "alpha", "SessionEnd");
    }
    assert.throws(getMissingEnablement, /alpha.*SessionEnd/);
}

function assertGetSettingPresentKeyReturnsItsValue() {
    assert.equal(getSetting({ settings: { A_KEY: "a-value" } }, "A_KEY"), "a-value");
}

function assertGetSettingMissingKeyThrowsAndNamesKey() {
    function getSettingWithOtherKeyOnly() {
        getSetting({ settings: { A_KEY: "a-value" } }, "B_KEY");
    }
    function getSettingWithNoSettings() {
        getSetting({}, "B_KEY");
    }
    assert.throws(getSettingWithOtherKeyOnly, /B_KEY/);
    assert.throws(getSettingWithNoSettings, /B_KEY/);
}

function assertValueStartingWithDotDotSlashResolvesFromDispatcherFolder() {
    const dispatcherDir = `${import.meta.dirname}/../dispatcher`;
    const settings = readSettings(createDir({ enablements: {}, values: { alpha: { ALPHA_KEY: "../plan-file-reminder/planning.md" } } }));
    settings.dispatcherDir = dispatcherDir;
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], resolve(`${import.meta.dirname}/..`, "plan-file-reminder/planning.md"));
}

function assertArrayValueIsJoinedWithLineBreaks() {
    // Scenario: an array value reaches the caller as one string.  Step 1: a user file sets ALPHA_KEY to ["line one", "line two"].
    const settings = readSettings(createDir({ enablements: {}, values: { alpha: { ALPHA_KEY: ["line one", "line two"] } } }));
    // Step 2: getValues returns one string with a line break between the two lines.
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], "line one\nline two");
}

function assertValueStartingWithTildeSlashGetsHomeFolder() {
    const settings = readSettings(createDir({ enablements: {}, values: { alpha: { ALPHA_KEY: "~/some/dir" } } }));
    assert.equal(getValues(settings, "alpha")["ALPHA_KEY"], `${homedir()}/some/dir`);
}

function main() {
    test("default only: values and enablements come from dispatch.json", assertDefaultOnlyValuesAndEnablementsComeFromDispatchJson);
    test("user override wins over the default", assertUserOverrideWinsOverTheDefault);
    test("a name with no values falls back to shared", assertNameWithNoValuesFallsBackToShared);
    test("an unknown name in user enablements throws", assertUnknownNameInUserEnablementsThrows);
    test("an unknown name in user values throws", assertUnknownNameInUserValuesThrows);
    test("a missing enablement throws and names the hook and event", assertMissingEnablementThrowsAndNamesHookAndEvent);
    test("getSetting: a present key returns its value", assertGetSettingPresentKeyReturnsItsValue);
    test("getSetting: a missing key throws and names the key", assertGetSettingMissingKeyThrowsAndNamesKey);
    test("a value that starts with ../ resolves from the dispatcher folder", assertValueStartingWithDotDotSlashResolvesFromDispatcherFolder);
    test("a value that is an array of strings is joined with line breaks", assertArrayValueIsJoinedWithLineBreaks);
    test("a value that starts with ~/ gets the home folder", assertValueStartingWithTildeSlashGetsHomeFolder);
}

if (import.meta.main) {
    main();
}
