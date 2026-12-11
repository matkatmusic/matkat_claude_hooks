// test-helpers
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { setCommittedFromGit } from "./setCommittedFromGit.ts";
import { createProject, createRepo, readState, writeAndCommitFile, writeStateFile, type DoneItem } from "./setCommittedFromGitTestHelpers.ts";

export function createCommittedRepo(): string {
    const repo = mkdtempSync(`${tmpdir()}/handoff-state-repo-`);
    createRepo(repo);
    mkdirSync(`${repo}/sub`);
    writeAndCommitFile(repo, "sub/d.ts");
    return repo;
}

export function readDoneItemForFiles(files: string[]): DoneItem {
    const root = createProject();
    const path = writeStateFile(root, files);
    setCommittedFromGit(path);
    return readState(path).done[0];
}
