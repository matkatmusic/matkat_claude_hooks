import assert from "node:assert/strict";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { validateUnlistedSharedWords } from "./strangerDirectStopRows.ts";
import { createContext } from "./strangerDirectSupport.ts";

function isCopiedPath(source: string): boolean {
    const name = path.basename(source);
    const isSkipped = name === "node_modules" || name === ".git" || name === ".env" || name === "user-dispatch.json" || name === "tests";
    return !isSkipped;
}

function test_validateUnlistedSharedWordsPassesOnCopyOfRepo(): void {
    const repo = path.resolve(import.meta.dirname, "..");
    const bed = mkdtempSync(path.join(tmpdir(), "direct-stop-"));
    const clone = path.join(bed, "claude_hooks");
    cpSync(repo, clone, { recursive: true, filter: isCopiedPath });
    const userDispatch = { enablements: {}, values: { "unlistedItems": { CLAUDE_HOOKS_UNLISTED_MIN_SHARED_WORDS: "2", CLAUDE_HOOKS_UNLISTED_MIN_WORD_LENGTH: "5" } } };
    writeFileSync(path.join(clone, "dispatcher", "user-dispatch.json"), JSON.stringify(userDispatch));
    const context = { ...createContext(bed, bed), clone };
    const result = validateUnlistedSharedWords(context);
    assert.equal(result.number, 37);
    assert.equal(result.ok, true);
}

test("validateUnlistedSharedWords passes on a copy of the repo with the unlisted-items settings", test_validateUnlistedSharedWordsPassesOnCopyOfRepo);
