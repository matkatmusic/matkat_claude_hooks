import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { validateBlockBashEdits } from "./strangerDirectBashRows.ts";
import { createContext } from "./strangerDirectSupport.ts";

function assertBlockBashEditsPasses(): void {
    const bed = mkdtempSync(path.join(tmpdir(), "direct-bash-"));
    const context = { ...createContext(bed, bed), clone: path.resolve(import.meta.dirname, "..") };
    const result = validateBlockBashEdits(context);
    assert.equal(result.number, 16);
    assert.equal(result.ok, true);
}

test("validateBlockBashEdits passes on the repo's own block-bash-edits hook", assertBlockBashEditsPasses);
