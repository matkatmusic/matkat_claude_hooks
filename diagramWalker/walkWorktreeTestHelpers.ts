// test-helpers Temp repos for the walk worktree tests.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename } from "node:path";
import { createRepoWithOneCommittedFile, executeGit } from "../worktreeSetup/newWorktreeTestHelpers.ts";

function getRepoDiagramFlow(): string {
    return [
        "flowchart TD",
        "  %% ==props==: {\"blockId\":\"B_START\",\"note\":\"needs: repoFolder\"}",
        "  B_START[\"Start\"]",
        "  %% ==props==: {\"blockId\":\"B_DONE\",\"note\":\"run: bun done.ts<br/>limit: 30\"}",
        "  B_DONE[\"Print done\"]",
        "  %% ==props==: {\"blockId\":\"B_EXIT\",\"note\":\"result: done\"}",
        "  B_EXIT[\"Exit\"]",
        "  B_START --> B_DONE",
        "  B_DONE --> B_EXIT",
    ].join("\n");
}

function getRepoDiagramClasses(): string {
    return [
        "  classDef Enter fill:#79d4fb",
        "  classDef Command fill:#ffffff",
        "  classDef Exit-complete fill:#5df9b5",
        "  class B_START Enter",
        "  class B_DONE Command",
        "  class B_EXIT Exit-complete",
        "",
    ].join("\n");
}

function writeRepoDiagram(folder: string): string {
    const diagramPath = `${folder}/repo.mmd`;
    writeFileSync(`${folder}/done.ts`, "console.log(\"done\");\n");
    writeFileSync(diagramPath, [getRepoDiagramFlow(), getRepoDiagramClasses()].join("\n"));
    return diagramPath;
}

export function createDetachedRepo(): string {
    const repoDir = createRepo();
    executeGit(repoDir, ["checkout", "-q", "--detach"]);
    return repoDir;
}

// The submodule is on a branch: git submodule add checks it out on main.
export function createRunFileOfSubmoduleWalk(): string {
    const submodule = createSubmoduleFolder();
    const runFolder = `${submodule}/../.claude_hooks/diagramWalker`;
    mkdirSync(runFolder, { recursive: true });
    writeFileSync(`${runFolder}/walk1-run.json`, JSON.stringify([{ isEnded: true, currentBlock: "B_EXIT_COMPLETE" }]));
    return submodule;
}

// Returns the saved values of the run file.
export function executeRepoWalk(repoDir: string): Record<string, string[]> {
    const folder = createRepo();
    const env = { ...process.env, CLAUDE_CODE_SESSION_ID: "walk-worktree-test", CLAUDE_HOOKS_SESSION_STATE_DIR: folder, CLAUDE_HOOKS_WALK_WORKTREE: "" };
    const walker = `${import.meta.dirname}/walkDiagram.ts`;
    const run = spawnSync("bun", [walker, "start", writeRepoDiagram(folder), "walk1", `repoFolder=${repoDir}`], { cwd: folder, encoding: "utf8", env });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    return JSON.parse(readFileSync(`${folder}/.claude_hooks/diagramWalker/walk1-run.json`, "utf8"))[0].savedValues;
}

export function createRepo(): string {
    const repoDir = createRepoWithOneCommittedFile();
    function removeRepo(): void {
        spawnSync("rm", ["-rf", `${homedir()}/Programming/${basename(repoDir)}-worktrees`, repoDir]);
    }
    process.once("exit", removeRepo);
    return repoDir;
}

export function createRepoWithChangedFile(): string {
    const repoDir = createRepo();
    appendFileSync(`${repoDir}/file.txt`, "changed\n");
    return repoDir;
}

export function createRepoWithUntrackedFile(): string {
    const repoDir = createRepo();
    writeFileSync(`${repoDir}/new.txt`, "new\n");
    return repoDir;
}

export function createLinkedWorktree(): string {
    const repoDir = createRepo();
    const linkedDir = `${repoDir}-linked`;
    executeGit(repoDir, ["worktree", "add", linkedDir, "-b", "linked"]);
    function removeLinkedWorktree(): void {
        spawnSync("rm", ["-rf", linkedDir]);
    }
    process.once("exit", removeLinkedWorktree);
    return linkedDir;
}

export function createSubfolderOfRepo(): string {
    const subfolder = `${createRepo()}/sub`;
    mkdirSync(subfolder);
    return subfolder;
}

export function createSubmoduleFolder(): string {
    const repoDir = createRepo();
    executeGit(repoDir, ["submodule", "add", createRepo(), "sub"]);
    return `${repoDir}/sub`;
}
