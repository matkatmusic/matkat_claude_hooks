// test-helpers
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { createDeadFile, getCleanSource } from "./skillBodyEmitterFixtures.ts";

export function assertEmitterRemovesDeadCodeOfFile(fileName: string): void {
    const { path } = createDeadFile(fileName);
    const body = buildSkillBody(`${path}\n`);
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
    assert.ok(body.includes(`${path}: removed 1 lines`));
}
