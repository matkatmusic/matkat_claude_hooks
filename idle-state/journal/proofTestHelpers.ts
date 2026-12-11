// test-helpers
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { HandoffJournalEntry } from "./journalTypes.ts";

export function createFolder(): string {
    const folder = mkdtempSync(join(tmpdir(), "journal-proofs-"));
    return realpathSync(folder);
}

export function executeGit(folder: string, args: string[], input?: string): string {
    const settings = ["-c", "user.name=test", "-c", "user.email=test@test", "-c", "protocol.file.allow=always"];
    const result = spawnSync("git", ["-C", folder, ...settings, ...args], { encoding: "utf8", input });
    if (result.status !== 0)
        throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
    return result.stdout.trim();
}

export function createCommit(repo: string, message: string): string {
    executeGit(repo, ["commit", "-q", "--allow-empty", "-m", message]);
    return executeGit(repo, ["rev-parse", "--short=7", "HEAD"]);
}

export function createRepo(): string {
    const repo = createFolder();
    executeGit(repo, ["init", "-q"]);
    createCommit(repo, "first");
    return repo;
}

export function createRepoWithSubmodule(): string {
    const repo = createRepo();
    executeGit(repo, ["submodule", "--quiet", "add", createRepo(), "lib"]);
    executeGit(repo, ["commit", "-q", "-m", "add lib"]);
    return repo;
}

export function createHandoff(journal: Partial<HandoffJournalEntry>[]): string {
    const handoffPath = join(createFolder(), "handoff.json");
    writeFileSync(handoffPath, JSON.stringify({ sessionId: "abcdef12-0000-0000-0000-000000000000", journal }));
    return handoffPath;
}

export function createEntry(proof: string, kind: string = "finished"): HandoffJournalEntry {
    return { promptStart: "do it", sentence: "Did a thing.", kind, proof };
}

export function executeCheck(handoffPath: string, projectRoot: string, extraArgs: string[] = [], configFolder: string = createFolder()) {
    const scriptPath = join(import.meta.dirname, "checkJournalProofs.ts");
    const env = { ...process.env, CLAUDE_CONFIG_DIR: configFolder };
    return spawnSync(process.execPath, [scriptPath, handoffPath, projectRoot, ...extraArgs], { env, encoding: "utf8" });
}

export function assertProofPasses(proof: string, projectRoot: string, kind: string = "finished"): void {
    const result = executeCheck(createHandoff([createEntry(proof, kind)]), projectRoot);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /all journal proofs are good/);
}

export function assertProofFails(proof: string, projectRoot: string, reason: RegExp, kind: string = "finished"): void {
    const result = executeCheck(createHandoff([createEntry(proof, kind)]), projectRoot);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, reason);
}
