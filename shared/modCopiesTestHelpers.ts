// test-helpers
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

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

export function extractCopy(path: string, functionNames = ["parseDefaultFile", "parseUserFile", "getEnablement", "readDefault", "readUser", "isEventEnabled"]): string {
    const lines = readFileSync(new URL(`../${path}`, import.meta.url), "utf8").split("\n");
    let copy = extractFunctionText(lines, "getDispatcherDir", path);
    for (let n = 0; n < functionNames.length; n++) {
        const functionText = extractFunctionText(lines, functionNames[n], path);
        copy += `\n${functionText}`;
    }
    return copy;
}
