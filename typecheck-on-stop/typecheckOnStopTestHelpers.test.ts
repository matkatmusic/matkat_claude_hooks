#!/usr/bin/env bun
import { after, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { executeHook, removeStateDir, setUpProject, setUpProjectFiles } from "./typecheckOnStopTestHelpers.ts";

function assertUneditedFileErrorsOnlyNote(): void {
    const { cwd, transcript_path } = setUpProjectFiles("good.ts", {
        "good.ts": "const x: number = 1;\n",
        "old.ts": 'const y: number = "old";\n',
    });
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }));
    assert.equal(parsed.decision, undefined);
    assert.match(parsed.systemMessage, /old\.ts/);
}

function assertEditedFileErrorsBlockWithNote(): void {
    const { cwd, transcript_path } = setUpProjectFiles("bad.ts", {
        "bad.ts": 'const x: number = "a";\n',
        "old.ts": 'const y: number = "old";\n',
    });
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }));
    assert.equal(parsed.decision, "block");
    assert.match(parsed.reason, /bad\.ts\(/);
    assert.match(parsed.reason, /old\.ts\(/);
}

function assertTotalErrorCountSurvivesCap(): void {
    const source = 'const a: number = "a";\nconst b: number = "b";\nconst c: number = "c";\n';
    const { cwd, transcript_path } = setUpProject("three.ts", source);
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }, "1"));
    assert.match(parsed.reason, /3 errors/);
}

// function assertTempProjectHoldsALocalTsc(): void {
//     // Make a temp project with the helper.
//     const { cwd } = setUpProject("good.ts", "const x: number = 1;\n");
//     // npx finds this tsc first, so a shell needs no global TypeScript.
//     assert.equal(existsSync(`${cwd}/node_modules/.bin/tsc`), true);
// }

function main(): void {
    after(removeStateDir);
//     test("a temp project holds a local tsc", assertTempProjectHoldsALocalTsc);
    test("does not block on errors in files that were not edited, and lists them as a note", assertUneditedFileErrorsOnlyNote);
    test("blocks on the edited file errors and lists the other file errors as a note", assertEditedFileErrorsBlockWithNote);
    test("reports the total error count even when the error lines are capped", assertTotalErrorCountSurvivesCap);
}

if (import.meta.main) {
    main();
}
