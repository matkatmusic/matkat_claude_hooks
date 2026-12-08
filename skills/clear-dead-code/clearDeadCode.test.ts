#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clearDeadCodeInPath } from "./clearDeadCode.ts";

function getCommitIdentity(): string[] {
    return ["-c", "user.name=test", "-c", "user.email=test@test"];
}

function createInnerRepository(root: string): string {
    const innerPath = join(root, "inner");
    mkdirSync(innerPath);
    execFileSync("git", ["init"], { cwd: innerPath });
    writeFileSync(join(innerPath, "inner.ts"), "keep();\n// doThing();\n");
    execFileSync("git", ["add", "."], { cwd: innerPath });
    execFileSync("git", [...getCommitIdentity(), "commit", "-m", "inner"], { cwd: innerPath });
    return innerPath;
}

function createOuterRepositoryWithSubmodule(root: string, innerPath: string): string {
    const outerPath = join(root, "outer");
    mkdirSync(outerPath);
    execFileSync("git", ["init"], { cwd: outerPath });
    execFileSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", innerPath, "sub"], { cwd: outerPath });
    execFileSync("git", [...getCommitIdentity(), "commit", "-m", "outer"], { cwd: outerPath });
    return outerPath;
}

function assertClearsDeadCodeInsideSubmodule(): void {
    const root = mkdtempSync(join(tmpdir(), "clear-dead-code-"));
    const innerPath = createInnerRepository(root);
    const outerPath = createOuterRepositoryWithSubmodule(root, innerPath);
    clearDeadCodeInPath(outerPath);
    assert.equal(readFileSync(join(outerPath, "sub", "inner.ts"), "utf8"), "keep();\n");
}

function assertKeepsCommentLinesInsideTemplateStrings(): void {
    const path = join(mkdtempSync(join(tmpdir(), "clear-dead-code-")), "style.ts");
    const source = "const a = `\n// doThing();\n/*\nconst b = 1;\n*/\n`;\n";
    writeFileSync(path, source);
    clearDeadCodeInPath(path);
    assert.equal(readFileSync(path, "utf8"), source);
}

function main(): void {
    test("clears dead code inside a submodule", assertClearsDeadCodeInsideSubmodule);
    test("keeps comment lines inside a template string", assertKeepsCommentLinesInsideTemplateStrings);
}

if (import.meta.main) {
    main();
}
