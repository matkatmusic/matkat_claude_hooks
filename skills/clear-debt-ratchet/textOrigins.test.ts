// The text of a program expression decides if an export can start in a plain test.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { BlockReason } from "./sourceFacts.ts";
import { findRunReason, getChildImportText } from "./textOriginsTestHelpers.ts";

test("test_a_program_path_made_with_join_or_resolve_is_named_by_its_last_part", () => {
    const before = `${getChildImportText()}import { join, resolve } from "node:path";\nconst LINT = resolve(import.meta.dirname, "..", "eslint");\nconst PANE = join("/usr/bin", "tmux");`;
    assert.equal(findRunReason("spawnSync(LINT);", before), undefined);
    assert.equal(findRunReason("spawnSync(PANE);", before), BlockReason.Blocked);
});
