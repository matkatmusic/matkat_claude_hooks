// The comment join loads typescript only for a script file with a comment candidate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

function getReflowModulePath(): string {
    return join(import.meta.dirname, "reflowSource.ts");
}

// A fresh process, so no other test has loaded typescript already.
function isTypescriptLoadedByJoin(fileName: string, source: string): boolean {
    const script = `
        const { applyReflowToSource } = require(${JSON.stringify(getReflowModulePath())});
        applyReflowToSource(${JSON.stringify(source)}, ${JSON.stringify(fileName)});
        console.log(Object.keys(require.cache).some((key) => key.includes("node_modules/typescript/")));
    `;
    const run = spawnSync(process.execPath, ["-e", script], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim() === "true";
}

function getNoLoadCases(): [string, string][] {
    return [
        ["a.css", "/* a note\n  more */"],
        ["a.html", "<!-- a note\n  more -->"],
        ["a.mmd", "%% a note"],
        ["a.md", "// a note"],
        ["a.ts", "const a = \"http://x\";"],
        ["a.tsx", "const a = 1;"],
        ["a.js", "const a = 1;"],
        ["a.jsx", "const a = 1;"],
        ["a.mjs", "const a = 1;"],
        ["a.cjs", "const a = 1;"],
    ];
}

function registerNoLoadTest(fileName: string, source: string): void {
    function assertTypescriptIsNotLoaded(): void {
        assert.equal(isTypescriptLoadedByJoin(fileName, source), false);
    }

    test(`test_${fileName} with ${JSON.stringify(source)} does not load typescript`, assertTypescriptIsNotLoaded);
}

function assertScriptFileWithCommentLoadsTypescript(): void {
    assert.equal(isTypescriptLoadedByJoin("a.ts", "// a note"), true);
}

function main(): void {
    for (const [fileName, source] of getNoLoadCases()) {
        registerNoLoadTest(fileName, source);
    }
    test("test_a script file with a comment candidate loads typescript", assertScriptFileWithCommentLoadsTypescript);
}

if (import.meta.main) {
    main();
}
