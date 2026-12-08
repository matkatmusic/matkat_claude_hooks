import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

// Mods cannot import shared code, so these copies must match.
function getRegisterPaths(): string[] {
    return [
        "anything-for-me/mod/hooks/register.ts",
        "ask-dont-dump/mod/hooks/dispatchSettings.ts",
        "idle-state/mod/hooks/dispatchSettings.ts",
        "context-exit/mod/hooks/dispatchSettings.ts",
        "prompt-intent/mod/hooks/register.ts",
        "tmux-helper/mod/hooks/dispatchSettings.ts",
    ];
}

function getValueRegisterPaths(): string[] {
    return [
        "idle-state/mod/hooks/dispatchSettings.ts",
        "context-exit/mod/hooks/dispatchSettings.ts",
        "tmux-helper/mod/hooks/dispatchSettings.ts",
    ];
}

// function extractDispatcherDirLine(lines: string[], path: string): string {
//     let dirLine = "";
//     for (let i = 0; i < lines.length; i++) {
//         const isDirLine = lines[i].startsWith("const DISPATCHER_DIR");
//         if (isDirLine)
//             dirLine = lines[i];
//     }
//     assert.notEqual(dirLine, "", `${path} has no const DISPATCHER_DIR line`);
//     return dirLine;
// }

function extractFunctionText(lines: string[], functionName: string, path: string): string {
    let functionStart = -1;
    for (let i = 0; i < lines.length; i++) {
        const isAsyncFunctionStart = lines[i].startsWith(`async function ${functionName}(`);
        const isSyncFunctionStart = lines[i].startsWith(`function ${functionName}(`);
        const isFunctionStart = isAsyncFunctionStart || isSyncFunctionStart;
        if (isFunctionStart)
            functionStart = i;
        const isFunctionEnd = functionStart !== -1 && lines[i] === "}";
        if (isFunctionEnd)
            return lines.slice(functionStart, i + 1).join("\n");
    }
    assert.fail(`${path} has no ${functionName} function`);
}

function extractCopy(path: string, functionNames = ["parseDefaultFile", "parseUserFile", "getEnablement", "readDefault", "readUser", "isEventEnabled"]): string {
    const lines = readFileSync(new URL(`../${path}`, import.meta.url), "utf8").split("\n");
    let copy = extractFunctionText(lines, "getDispatcherDir", path);
    for (let n = 0; n < functionNames.length; n++) {
        const functionText = extractFunctionText(lines, functionNames[n], path);
        copy += `\n${functionText}`;
    }
    return copy;
}

function assertEnablementCopiesAreIdentical(): void {
    const registerPaths = getRegisterPaths();
    const sourceCopy = extractCopy(registerPaths[0]);
    for (let i = 1; i < registerPaths.length; i++) {
        const otherCopy = extractCopy(registerPaths[i]);
        assert.equal(otherCopy, sourceCopy, `${registerPaths[0]} and ${registerPaths[i]} differ`);
    }
}

function assertValueCopiesAreIdentical(): void {
    const valueRegisterPaths = getValueRegisterPaths();
    const sourceCopy = extractCopy(valueRegisterPaths[0], ["getValue", "readValue"]);
    for (let i = 1; i < valueRegisterPaths.length; i++) {
        const otherCopy = extractCopy(valueRegisterPaths[i], ["getValue", "readValue"]);
        assert.equal(otherCopy, sourceCopy, `${valueRegisterPaths[0]} and ${valueRegisterPaths[i]} differ`);
    }
}

function getLogFailurePaths(): string[] {
    return [
        "anything-for-me/mod/hooks/logHookFailure.ts",
        "ask-dont-dump/mod/hooks/logHookFailure.ts",
        "idle-state/mod/hooks/logHookFailure.ts",
        "context-exit/mod/hooks/logHookFailure.ts",
        "prompt-intent/mod/hooks/logHookFailure.ts",
        "tmux-helper/mod/hooks/logHookFailure.ts",
    ];
}

function assertLogFailureCopiesAreIdentical(): void {
    const logFailurePaths = getLogFailurePaths();
    const sourceText = readFileSync(new URL(`../${logFailurePaths[0]}`, import.meta.url), "utf8");
    for (let i = 1; i < logFailurePaths.length; i++) {
        const otherText = readFileSync(new URL(`../${logFailurePaths[i]}`, import.meta.url), "utf8");
        assert.equal(otherText, sourceText, `${logFailurePaths[0]} and ${logFailurePaths[i]} differ`);
    }
}

test("logHookFailure.ts copies are identical in all five mods", assertLogFailureCopiesAreIdentical);

test("DISPATCHER_DIR, parse, look-up, readDefault, readUser and isEventEnabled copies are identical in all three mods", assertEnablementCopiesAreIdentical);

test("getValue and readValue copies are identical in the idle-state and context-exit mods", assertValueCopiesAreIdentical);
