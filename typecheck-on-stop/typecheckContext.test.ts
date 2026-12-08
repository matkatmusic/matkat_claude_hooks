#!/usr/bin/env bun
import { after, test } from "node:test";
import { strict as assert } from "node:assert";
import { executeHook, removeStateDir, setUpProject } from "./typecheckOnStopTestHelpers.ts";

function assertTsTypeErrorBlocksStop(): void {
    const { cwd, transcript_path } = setUpProject("bad.ts", 'const x: number = "a";\n');
    const output = executeHook({ cwd, transcript_path, stop_hook_active: false });
    const parsed = JSON.parse(output);
    assert.equal(parsed.decision, "block");
    assert.match(parsed.reason, /TS2322/);
}

function assertCleanProjectAllowsStop(): void {
    const { cwd, transcript_path } = setUpProject("good.ts", "const x: number = 1;\n");
    const output = executeHook({ cwd, transcript_path, stop_hook_active: false });
    assert.equal(output, "");
}

function main(): void {
    after(removeStateDir);
    test("blocks the stop when an edited .ts file has a type error", assertTsTypeErrorBlocksStop);
    test("allows the stop when the project type checks", assertCleanProjectAllowsStop);
}

if (import.meta.main) {
    main();
}
