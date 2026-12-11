#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clearDeadCodeInPath } from "./clearDeadCode.ts";
import { createInnerRepository, createOuterRepositoryWithSubmodule } from "./clearDeadCodeTestHelpers.ts";

test("clears dead code inside a submodule", () => {
    const root = mkdtempSync(join(tmpdir(), "clear-dead-code-"));
    const innerPath = createInnerRepository(root);
    const outerPath = createOuterRepositoryWithSubmodule(root, innerPath);
    clearDeadCodeInPath(outerPath);
    assert.equal(readFileSync(join(outerPath, "sub", "inner.ts"), "utf8"), "keep();\n");
});

test("keeps comment lines inside a template string", () => {
    const path = join(mkdtempSync(join(tmpdir(), "clear-dead-code-")), "style.ts");
    const source = "const a = `\n// doThing();\n/*\nconst b = 1;\n*/\n`;\n";
    writeFileSync(path, source);
    clearDeadCodeInPath(path);
    assert.equal(readFileSync(path, "utf8"), source);
});
