// test-helpers
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createDeadFile, createFolder, getCleanSource, getDeadSource, spawnEmitter } from "./skillBodyEmitterFixtures.ts";

export function assertTypedTextNamesFileWithSpace(typedText: string): void {
    const { folder, path } = createDeadFile("with space.ts");
    const result = spawnEmitter(folder, typedText);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
}

export function assertTypedTextNamesHomeFile(typedText: string): void {
    const home = createDeadFile("plain.ts");
    const result = spawnEmitter(createFolder(), typedText, home.folder);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(home.path, "utf8"), getCleanSource());
}

export function assertEmptyTypedTextChangesNoFile(typedText: string): void {
    const { folder, path } = createDeadFile("plain.ts");
    const result = spawnEmitter(folder, typedText);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(path, "utf8"), getDeadSource());
    assert.equal(String(result.stdout).includes("removed"), false);
}
