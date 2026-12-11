// test-helpers
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";

export function createTemporaryFolder(): string {
    return mkdtempSync(`${tmpdir()}/fixtures-test-`);
}
