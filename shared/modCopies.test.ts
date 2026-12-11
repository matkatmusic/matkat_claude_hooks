import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { extractCopy } from "./modCopiesTestHelpers.ts";

// Mods cannot import shared code, so these copies must match.
test("logHookFailure.ts copies are identical in all five mods", () => {
    const logFailurePaths = [
        "anything-for-me/mod/hooks/logHookFailure.ts",
        "ask-dont-dump/mod/hooks/logHookFailure.ts",
        "idle-state/mod/hooks/logHookFailure.ts",
        "context-exit/mod/hooks/logHookFailure.ts",
        "prompt-intent/mod/hooks/logHookFailure.ts",
        "tmux-helper/mod/hooks/logHookFailure.ts",
    ];
    const sourceText = readFileSync(new URL(`../${logFailurePaths[0]}`, import.meta.url), "utf8");
    for (let i = 1; i < logFailurePaths.length; i++) {
        const otherText = readFileSync(new URL(`../${logFailurePaths[i]}`, import.meta.url), "utf8");
        assert.equal(otherText, sourceText, `${logFailurePaths[0]} and ${logFailurePaths[i]} differ`);
    }
});

test("DISPATCHER_DIR, parse, look-up, readDefault, readUser and isEventEnabled copies are identical in all three mods", () => {
    const registerPaths = [
        "anything-for-me/mod/hooks/register.ts",
        "ask-dont-dump/mod/hooks/dispatchSettings.ts",
        "idle-state/mod/hooks/dispatchSettings.ts",
        "context-exit/mod/hooks/dispatchSettings.ts",
        "prompt-intent/mod/hooks/register.ts",
        "tmux-helper/mod/hooks/dispatchSettings.ts",
    ];
    const sourceCopy = extractCopy(registerPaths[0]);
    for (let i = 1; i < registerPaths.length; i++) {
        const otherCopy = extractCopy(registerPaths[i]);
        assert.equal(otherCopy, sourceCopy, `${registerPaths[0]} and ${registerPaths[i]} differ`);
    }
});

test("getValue and readValue copies are identical in the idle-state and context-exit mods", () => {
    const valueRegisterPaths = [
        "idle-state/mod/hooks/dispatchSettings.ts",
        "context-exit/mod/hooks/dispatchSettings.ts",
        "tmux-helper/mod/hooks/dispatchSettings.ts",
    ];
    const sourceCopy = extractCopy(valueRegisterPaths[0], ["getValue", "readValue"]);
    for (let i = 1; i < valueRegisterPaths.length; i++) {
        const otherCopy = extractCopy(valueRegisterPaths[i], ["getValue", "readValue"]);
        assert.equal(otherCopy, sourceCopy, `${valueRegisterPaths[0]} and ${valueRegisterPaths[i]} differ`);
    }
});
