// test-helpers
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { createRepo } from "./tempRepoTestHelpers.ts";

export interface EmittedBody {
    body: string;
    repoRoot: string;
    scriptPath: string;
    duplicatesPath: string;
}

export function emitBody(files: Record<string, string>, typedText = "5"): EmittedBody {
    const repoRoot = createRepo(files);
    const body = buildSkillBody({ typedText, repoRoot, maxFileLines: 150, stamp: "s1" });
    const outputFolder = `${repoRoot}/.claude_hooks/prune-tests/s1`;
    return { body, repoRoot, scriptPath: `${outputFolder}/pruneTests.workflow.js`, duplicatesPath: `${outputFolder}/verdicts/duplicates.json` };
}

// Runs each bun command that the body prints, in its order. The shell starts outside the repo.
export function executePrintedCommands(body: string): number {
    const commands = [...body.matchAll(/`(bun [^`]*)`\./g)];
    for (const [, command] of commands)
        execFileSync("sh", ["-c", command!], { cwd: tmpdir(), encoding: "utf8" });
    return commands.length;
}

// The kept log that holds each test of one file with this body.
export function createKeptLogText(title: string, fingerprint: string): string {
    return JSON.stringify([{ test: title, fingerprint, reason: "r" }]);
}

export function listWorkflowChunkText(emitted: EmittedBody): string {
    const hasScript = existsSync(emitted.scriptPath);
    return hasScript ? readFileSync(emitted.scriptPath, "utf8") : "";
}
