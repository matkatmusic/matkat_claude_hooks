#!/usr/bin/env bun
import { after, test } from "node:test";
import { strict as assert } from "node:assert";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHook, getBlockCountPath, removeStateDir, setUpProject } from "./typecheckOnStopTestHelpers.ts";

function assertEnvLimitCapsErrorLines(): void {
    const source = 'const a: number = "a";\nconst b: number = "b";\n';
    const { cwd, transcript_path } = setUpProject("two.ts", source);
    const output = executeHook({ cwd, transcript_path, stop_hook_active: false }, "1");
    const parsed = JSON.parse(output);
    const reasonLines: string[] = parsed.reason.split("\n");
    const errorLines: string[] = [];
    for (let i = 0; i < reasonLines.length; i++) {
        const isErrorLine = reasonLines[i].includes("error TS");
        if (isErrorLine)
            errorLines.push(reasonLines[i]);
    }
    assert.equal(errorLines.length, 1);
}

function assertTscStartFailureBlocksWithStderr(): void {
    const { cwd, transcript_path } = setUpProject("good.ts", "const x: number = 1;\n");
    const fakeBin = mkdtempSync(`${tmpdir()}/typecheck-on-stop-bin-`);
    mkdirSync(fakeBin, { recursive: true });
    writeFileSync(`${fakeBin}/npx`, "#!/bin/sh\necho boom-from-fake-npx >&2\nexit 1\n");
    chmodSync(`${fakeBin}/npx`, 0o755);
    const env = { PATH: `${fakeBin}:${process.env.PATH}` };
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }, "20", env));
    assert.equal(parsed.decision, "block");
    assert.match(parsed.reason, /boom-from-fake-npx/);
}

function assertActiveStopBlocksUntilLimit(): void {
    const { cwd, transcript_path } = setUpProject("bad.ts", 'const x: number = "a";\n');
    const decisions: (string | undefined)[] = [];
    for (let i = 0; i < 6; i++) {
        const output = executeHook({ cwd, transcript_path, stop_hook_active: true }, "20", {}, true);
        decisions.push(JSON.parse(output).decision);
    }
    rmSync(getBlockCountPath(transcript_path), { force: true });
    assert.equal(decisions[0], "block");
    assert.equal(decisions[1], "block");
    assert.notEqual(decisions[5], "block");
}

function main(): void {
    after(removeStateDir);
    test("keeps only as many error lines as the env limit allows", assertEnvLimitCapsErrorLines);
    test("blocks loudly with stderr when tsc fails to start", assertTscStartFailureBlocksWithStderr);
    test("keeps blocking when stop_hook_active is true, and stops blocking after the limit", assertActiveStopBlocksUntilLimit);
}

if (import.meta.main) {
    main();
}
