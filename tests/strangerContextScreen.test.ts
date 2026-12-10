import assert from "node:assert/strict";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { getFillerFileCount } from "./strangerConstants.ts";
import { readWarningLevel, writeFillerFiles } from "./strangerContextScreen.ts";

function assertReadWarningLevelReadsPercentFromContextExitLine() {
    assert.equal(readWarningLevel("x\ncontext-exit: context is above 50%\ny"), 50);
    assert.equal(readWarningLevel("above 50% but not the right line"), null);
}
test("readWarningLevel reads the percent from the context-exit line and returns null without one", assertReadWarningLevelReadsPercentFromContextExitLine);

function assertWriteFillerFilesWritesOneFilePerFillerFile() {
    const project = mkdtempSync(path.join(tmpdir(), "stranger-filler-"));
    writeFillerFiles(project);
    assert.equal(readdirSync(project).length, getFillerFileCount());
}
test("writeFillerFiles writes one file per filler file", assertWriteFillerFilesWritesOneFilePerFillerFile);
