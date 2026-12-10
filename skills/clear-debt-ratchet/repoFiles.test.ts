// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readRepoRoot } from "./repoFiles.ts";
import { createRepo, getSourceText, readRepoFile, renameTexts, executeReportThenRename } from "./renameDebtTestHelper.ts";

function assertAFileInASubmoduleIsRenamedAndImportsAcrossItChange(): void {
    const inner = createRepo({ "a-b.ts": getSourceText() });
    spawnSync("git", ["add", "-A"], { cwd: inner });
    spawnSync("git", ["commit", "-q", "-m", "inner"], { cwd: inner });
    const repo = createRepo({ "importer.ts": `import "./sub/a-b.ts";\n` });
    const added = spawnSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"], { cwd: repo, encoding: "utf8" });
    assert.equal(added.status, 0, added.stderr);
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(existsSync(`${repo}/sub/aB.ts`), true);
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./sub/aB.ts";\n`);
}

function assertFilesThatGitIgnoresAndNodeModulesAreNotRead(): void {
    const text = `import "./a-b.ts";\n`;
    const files = { ".gitignore": "skip/\nnode_modules/\n", "skip/user.ts": text, "node_modules/pkg/user.ts": text };
    const { repo, run } = renameTexts(files);
    assert.equal(readRepoFile(repo, "skip/user.ts"), text);
    assert.equal(readRepoFile(repo, "node_modules/pkg/user.ts"), text);
    assert.equal(run.stdout.includes("skip/"), false);
    assert.equal(run.stdout.includes("node_modules"), false);
}

// No program named git can start from a PATH folder that does not exist.
function assertReadRepoRootStartsNoGit(): void {
    const repo = createRepo({ "lib/deep/b.ts": getSourceText() });
    const programPath = process.env.PATH;
    process.env.PATH = "/no-such-folder";
    try {
        assert.equal(readRepoRoot(`${repo}/lib/deep`, new Map()), repo);
    }
    finally {
        process.env.PATH = programPath;
    }
}
test("test_read_repo_root_starts_no_git", assertReadRepoRootStartsNoGit);

test("test_a_file_in_a_submodule_is_renamed_and_imports_across_it_change", assertAFileInASubmoduleIsRenamedAndImportsAcrossItChange);

test("test_files_that_git_ignores_and_node_modules_are_not_read", assertFilesThatGitIgnoresAndNodeModulesAreNotRead);
