// test-helpers
import { mkdtempSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { getStylisticEslintConfig, writeTranscript, executeHook } from "./debtRatchetTestHelpers.ts";

export function listCleanPageHead(): string[] {
    return ["<!DOCTYPE html>", '<html lang="en">', "<head>", '  <meta charset="utf-8">', "  <title>Test</title>"];
}

export function listCleanPageTail(): string[] {
    return ["</head>", "<body>", "  <h1>Hi</h1>", "</body>", "</html>"];
}

export function createCommittedStylisticRepo(): string {
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-stylistic-`);
    spawnSync("git", ["init"], { cwd: dir });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: dir });
    spawnSync("git", ["config", "user.name", "test"], { cwd: dir });
    symlinkSync(`${resolve(import.meta.dirname, "..")}/node_modules`, `${dir}/node_modules`);
    writeFileSync(`${dir}/eslint.config.js`, getStylisticEslintConfig());
    writeFileSync(`${dir}/subject.ts`, "export function computeValue(x) {\n  if (x > 0) {\n    return 1;\n  }\n  else {\n    return 2;\n  }\n}\n");
    writeFileSync(`${dir}/subject.test.ts`, "export function getCheck(): number {\n  return 1;\n}\n");
    spawnSync("git", ["add", "-A"], { cwd: dir });
    spawnSync("git", ["commit", "-m", "initial"], { cwd: dir });
    return dir;
}

export function writeCuddledSubject(dir: string): void {
    writeFileSync(`${dir}/subject.ts`, "export function computeValue(x) {\n  if (x > 0) {\n    return 1;\n  } else {\n    return 2;\n  }\n}\n");
}

export function executeHookForSubject(dir: string, sessionId: string): string {
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-transcript-`);
    const transcript_path = writeTranscript(transcriptDir, `${dir}/subject.ts`);
    return executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
}
