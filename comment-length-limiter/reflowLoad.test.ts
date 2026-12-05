// typescript is slow to load, so the comment join loads it only for a script file with a comment candidate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const REFLOW_MODULE = join(import.meta.dirname, "reflowComments.ts");

// A fresh process, so no other test has loaded typescript already.
function isTypescriptLoadedByJoin(fileName: string, source: string): boolean {
    const script = `
        const { applyReflowToSource } = require(${JSON.stringify(REFLOW_MODULE)});
        applyReflowToSource(${JSON.stringify(source)}, ${JSON.stringify(fileName)});
        console.log(Object.keys(require.cache).some((key) => key.includes("node_modules/typescript/")));
    `;
    const run = spawnSync(process.execPath, ["-e", script], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim() === "true";
}

const NO_LOAD_CASES: [string, string][] = [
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

for (const [fileName, source] of NO_LOAD_CASES) {
    test(`test_${fileName} with ${JSON.stringify(source)} does not load typescript`, () => {
        assert.equal(isTypescriptLoadedByJoin(fileName, source), false);
    });
}

test("test_a script file with a comment candidate loads typescript", () => {
    assert.equal(isTypescriptLoadedByJoin("a.ts", "// a note"), true);
});
