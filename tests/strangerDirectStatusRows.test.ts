import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { validateStatusUnknownModel } from "./strangerDirectStatusRows.ts";
import { createContext } from "./strangerDirectSupport.ts";

function assertStatusUnknownModelPasses(): void {
    const bed = mkdtempSync(path.join(tmpdir(), "direct-status-"));
    const context = { ...createContext(bed, bed), clone: path.resolve(import.meta.dirname, "..") };
    const result = validateStatusUnknownModel(context);
    assert.equal(result.number, 30);
    assert.equal(result.ok, true);
}

test("validateStatusUnknownModel passes on the repo's own status line", assertStatusUnknownModelPasses);
