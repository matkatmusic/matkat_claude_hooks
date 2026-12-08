#!/usr/bin/env bun
import { after, test } from "node:test";
import { strict as assert } from "node:assert";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { executeHook, getBlockCountPath, getStateDir, removeStateDir, setUpProject, writeTranscript } from "./typecheckOnStopTestHelpers.ts";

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

function assertTsxTypeErrorBlocksStop(): void {
    const { cwd, transcript_path } = setUpProject("bad.tsx", 'const x: number = "a";\n');
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }));
    assert.equal(parsed.decision, "block");
    assert.match(parsed.reason, /bad\.tsx/);
}

function assertMtsTypeErrorBlocksStop(): void {
    const cwd = mkdtempSync(`${tmpdir()}/typecheck-on-stop-`);
    writeFileSync(`${cwd}/tsconfig.json`, JSON.stringify({ compilerOptions: { strict: true, noEmit: true }, include: ["*.mts"] }));
    writeFileSync(`${cwd}/bad.mts`, 'const x: number = "a";\n');
    const transcript_path = writeTranscript(cwd, `${cwd}/bad.mts`);
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }));
    assert.equal(parsed.decision, "block");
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

function assertMissingHelperLogMakesNoFile(): void {
    const { cwd } = setUpProject("good.ts", "const x: number = 1;\n");
    const missingDir = `${cwd}/subagents`;
    const agent_transcript_path = `${missingDir}/agent-side-call.jsonl`;
    const run = spawnSync("bun", [`${import.meta.dirname}/typecheckOnStop.ts`], {
        input: JSON.stringify({ settings: { CLAUDE_HOOKS_SESSION_STATE_DIR: getStateDir(), CLAUDE_HOOKS_TYPECHECK_MAX_ERROR_LINES: "20" }, cwd, agent_transcript_path, stop_hook_active: false }),
        encoding: "utf8",
    });
    assert.equal(run.status, 0);
    assert.equal(existsSync(agent_transcript_path), false);
    assert.equal(existsSync(missingDir), false);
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
    test("blocks the stop when an edited .ts file has a type error", assertTsTypeErrorBlocksStop);
    test("allows the stop when the project type checks", assertCleanProjectAllowsStop);
    test("keeps only as many error lines as the env limit allows", assertEnvLimitCapsErrorLines);
    test("blocks the stop when an edited .tsx file has a type error", assertTsxTypeErrorBlocksStop);
    test("blocks the stop when an edited .mts file has a type error", assertMtsTypeErrorBlocksStop);
    test("blocks loudly with stderr when tsc fails to start", assertTscStartFailureBlocksWithStderr);
    test("a subagent stop with no helper log makes no file and exits clean", assertMissingHelperLogMakesNoFile);
    test("keeps blocking when stop_hook_active is true, and stops blocking after the limit", assertActiveStopBlocksUntilLimit);
}

if (import.meta.main) {
    main();
}
