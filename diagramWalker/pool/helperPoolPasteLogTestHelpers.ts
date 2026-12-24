// test-helpers Reads walker.log after the pool pastes a job start text into a fake helper chat.
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { createGitFolder } from "../walkDiagramTestHelpers.ts";
import { appendPastedTextToWalkerLog, getWalkerLogPath, PasteKind } from "../walkerLog.ts";
import { addHelper, addOpenJob, addOverseerPane, addQueuedWork, createPoolBed, executePool, setHighestHelperNumber, type PoolBed } from "./helperPoolTestHelpers.ts";

// The start text has four lines. Each logged line names the walk and the chat.
function assertStartTextIsLogged(bed: PoolBed, pasteKind: string, walkName: string, helperNumber: number): void {
    const logText = readFileSync(getWalkerLogPath(bed.queuedRepo.repo), "utf8");
    const lineStart = ` ${walkName} ${pasteKind} to pool helper ${helperNumber}: `;
    const pastedLines: string[] = [];
    for (const line of logText.split("\n")) {
        const startAt = line.indexOf(lineStart);
        if (startAt !== -1)
            pastedLines.push(line.slice(startAt + lineStart.length));
    }
    assert.equal(pastedLines.length, 4, logText);
    assert.equal(pastedLines[0], "Run this command:");
    assert.ok(pastedLines[1].includes(`walkName=${walkName}`), pastedLines[1]);
    assert.equal(pastedLines[2], "Then do what the walker prints.");
    assert.equal(pastedLines[3], "Do not ask the user. When you cannot decide, end the job with a reason.");
}

// The walker and the log window use the project root, also when the pool gets a folder inside it.
export function assertPasteGoesToTheProjectRootLog(): void {
    const root = createGitFolder();
    const innerFolder = join(root, "inner");
    mkdirSync(innerFolder);
    appendPastedTextToWalkerLog(innerFolder, "walk1", PasteKind.First, "pool helper 1", "hello");
    assert.match(readFileSync(getWalkerLogPath(realpathSync(root)), "utf8"), /walk1 paste to pool helper 1: hello/);
}

export function assertStartPasteIsLogged(t: TestContext): void {
    const bed = createPoolBed(t);
    addOverseerPane(bed);
    addHelper(bed, 1);
    setHighestHelperNumber(bed, 1);
    addQueuedWork(bed, bed.queuedRepo.aPath);
    const result = executePool(bed, "start", "helperWorkLoop.mmd");
    assert.equal(result.status, 0, result.stderr);
    const walkName = result.stdout.split(" ")[0];
    assertStartTextIsLogged(bed, "paste", walkName, 1);
    assert.ok(!result.stdout.includes("Run this command:"));
}

export function assertResendIsLogged(t: TestContext): void {
    const bed = createPoolBed(t);
    addHelper(bed, 1);
    addHelper(bed, 2);
    addOpenJob(bed, "walk1", 1, Math.floor(Date.now() / 1000) - 400);
    // no job ends, so the wait ends at its limit after the resend
    executePool(bed, "wait", "3");
    assertStartTextIsLogged(bed, "resend", "walk1", 2);
}
