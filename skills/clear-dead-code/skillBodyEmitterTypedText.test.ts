// The emitter reads the path from the typed text.  Each test uses a new temp folder, because the emitter removes lines from files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createDeadFile, createFolder, getCleanSource, getDeadSource, spawnEmitter } from "./skillBodyEmitterFixtures.ts";

function assertTypedTextNamesFileWithSpace(typedText: string): void {
    const { folder, path } = createDeadFile("with space.ts");
    const result = spawnEmitter(folder, typedText);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
}

function assertTypedTextNamesHomeFile(typedText: string): void {
    const home = createDeadFile("plain.ts");
    const result = spawnEmitter(createFolder(), typedText, home.folder);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(home.path, "utf8"), getCleanSource());
}

function assertEmptyTypedTextChangesNoFile(typedText: string): void {
    const { folder, path } = createDeadFile("plain.ts");
    const result = spawnEmitter(folder, typedText);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(path, "utf8"), getDeadSource());
    assert.equal(String(result.stdout).includes("removed"), false);
}

function registerTypedTextTests(): void {
    for (const typedText of ['"with space.ts"', "'with space.ts'", "  with space.ts  \n\n"]) {
        const assertNamesFile = assertTypedTextNamesFileWithSpace.bind(null, typedText);
        test(`test_typed text ${JSON.stringify(typedText)} names the file with space.ts`, { timeout: 30000 }, assertNamesFile);
    }
    for (const typedText of ["~/plain.ts", '"~/plain.ts"']) {
        const assertNamesHomeFile = assertTypedTextNamesHomeFile.bind(null, typedText);
        test(`test_typed text ${JSON.stringify(typedText)} names a file of the home folder`, { timeout: 30000 }, assertNamesHomeFile);
    }
    for (const typedText of ["", "\n", "   \n  \n", '""']) {
        const assertChangesNoFile = assertEmptyTypedTextChangesNoFile.bind(null, typedText);
        test(`test_typed text ${JSON.stringify(typedText)} changes no file`, { timeout: 30000 }, assertChangesNoFile);
    }
}

if (import.meta.main) {
    registerTypedTextTests();
}
