// test-helpers
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { addSubmoduleFolder, createSubmoduleSource } from "./submoduleTestsTestHelpers.ts";

// The submodule lib has a change, the submodule still has none.
export function createRepoWithPythonSubmodules(rootFiles: Record<string, string>): string {
    const repo = createSubmoduleSource(rootFiles);
    addSubmoduleFolder(repo, createSubmoduleSource({ "test_lib.py": "" }), "lib");
    addSubmoduleFolder(repo, createSubmoduleSource({ "test_still.py": "" }), "still");
    writeFileSync(`${repo}/lib/new.py`, "");
    return repo;
}

export function createRepoWithChangedInnerSubmodule(): string {
    const outer = createSubmoduleSource({});
    addSubmoduleFolder(outer, createSubmoduleSource({ "test_in.py": "" }), "inner");
    const repo = createSubmoduleSource({});
    addSubmoduleFolder(repo, outer, "outer");
    writeFileSync(`${repo}/outer/inner/new.py`, "");
    return repo;
}

// The space in the folder name shows that the commands quote the path.
export function createPythonProject(files: Record<string, string>): string {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/python tests-`));
    for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(`${folder}/${name}`), { recursive: true });
        writeFileSync(`${folder}/${name}`, text);
    }
    return folder;
}

// The fields that startLap has merged before the Python lines are added.
export function createLapReport(action: string): Record<string, unknown> {
    return { action, testStepLines: [], submodulesWithoutTestCommand: [] };
}

export function formatRunnerCommand(repoRoot: string, python: string, folder: string): string {
    const runnerPath = resolve(import.meta.dirname, "../../shared/runPythonTests.py");
    return `env -C "${repoRoot}" ${python} -B "${runnerPath}" "${folder}"`;
}
