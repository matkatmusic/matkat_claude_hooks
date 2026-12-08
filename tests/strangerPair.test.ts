import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { removePromptFiles } from "./strangerPair.ts";

function assertRemovePromptFilesDeletesFilesAndIgnoresMissingOnes() {
    const bed = mkdtempSync(path.join(tmpdir(), "stranger-pair-"));
    mkdirSync(path.join(bed, "project"));
    writeFileSync(path.join(bed, "project", "bad.ts"), "x");
    removePromptFiles(bed);
    assert.equal(existsSync(path.join(bed, "project", "bad.ts")), false);
}

test("removePromptFiles deletes the files the prompts make and ignores missing ones", assertRemovePromptFilesDeletesFilesAndIgnoresMissingOnes);

// weak test (2): checks only the argument count, so it passes with an empty function body
