#!/usr/bin/env bun
import { after, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { addNodeModulesLink, executeHook, getStateDir,removeStateDir, setUpProject, writeTranscript } from "./typecheckOnStopTestHelpers.ts";

function assertTsxTypeErrorBlocksStop(): void {
    const { cwd, transcript_path } = setUpProject("bad.tsx", 'const x: number = "a";\n');
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }));
    assert.equal(parsed.decision, "block");
    assert.match(parsed.reason, /bad\.tsx/);
}

function assertMtsTypeErrorBlocksStop(): void {
    const cwd = mkdtempSync(`${tmpdir()}/typecheck-on-stop-`);
    addNodeModulesLink(cwd);
    writeFileSync(`${cwd}/tsconfig.json`, JSON.stringify({ compilerOptions: { strict: true, noEmit: true }, include: ["*.mts"] }));
    writeFileSync(`${cwd}/bad.mts`, 'const x: number = "a";\n');
    const transcript_path = writeTranscript(cwd, `${cwd}/bad.mts`);
    const parsed = JSON.parse(executeHook({ cwd, transcript_path, stop_hook_active: false }));
    assert.equal(parsed.decision, "block");
    // TS2322 comes only from a type check that ran.
    assert.match(parsed.reason, /bad\.mts\(.*TS2322/);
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

function main(): void {
    after(removeStateDir);
    test("blocks the stop when an edited .tsx file has a type error", assertTsxTypeErrorBlocksStop);
    test("blocks the stop when an edited .mts file has a type error", assertMtsTypeErrorBlocksStop);
    test("a subagent stop with no helper log makes no file and exits clean", assertMissingHelperLogMakesNoFile);
}

if (import.meta.main) {
    main();
}
