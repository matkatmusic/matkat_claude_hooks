import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { Session } from "./strangerConstants.ts";
import { readSittingTurns } from "./strangerExit.ts";

function assertReadSittingTurnsReadsTheTurnsOfTheLastSitting() {
    const bed = mkdtempSync(path.join(tmpdir(), "stranger-exit-"));
    mkdirSync(path.join(bed, "state"));
    writeFileSync(path.join(bed, "state", "abc.json"), JSON.stringify({ sittings: [{ turns: 4 }, { turns: 1 }] }));
    const session: Session = { name: "%1", id: "abc", model: "m", projectsDir: bed, knownJsonlFiles: new Set(), jsonlPath: null, bed };
    assert.equal(readSittingTurns(bed, session), 1);
}

test("readSittingTurns reads the turns of the last sitting", assertReadSittingTurnsReadsTheTurnsOfTheLastSitting);

// weak test (2): checks only the argument counts, so it passes with empty function bodies
