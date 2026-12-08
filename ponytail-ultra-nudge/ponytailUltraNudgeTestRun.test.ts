import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, writeFileSync } from "node:fs";
import { createSessionId, getStateDir, readStateFile, removeStateDir } from "./ponytailUltraNudgeTestRun.ts";

function testCreateSessionIdGivesANewIdEachCall() {
    // Two calls with the same label give two different ids.
    assert.notEqual(createSessionId("label"), createSessionId("label"));
}

function testReadStateFileReadsTheStateOfOneSession() {
    // Write a state file into the state folder.
    const sessionId = createSessionId("read-state");
    writeFileSync(`${getStateDir()}/${sessionId}.json`, JSON.stringify({ ponytailUltraInvoked: true }));
    // The read gives the same data.
    assert.deepEqual(readStateFile(sessionId), { ponytailUltraInvoked: true });
}

function testRemoveStateDirRemovesTheFolder() {
    const stateDir = getStateDir();
    removeStateDir();
    // The folder is gone.
    assert.equal(existsSync(stateDir), false);
}

test("createSessionId gives a new id on each call", testCreateSessionIdGivesANewIdEachCall);
test("readStateFile reads the state of one session", testReadStateFileReadsTheStateOfOneSession);
test("removeStateDir removes the state folder", testRemoveStateDirRemovesTheFolder);
