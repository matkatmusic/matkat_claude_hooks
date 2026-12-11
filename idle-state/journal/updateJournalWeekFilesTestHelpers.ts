// test-helpers
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { getJournalFolder } from "./weekFileTestHelpers.ts";

export function spawnUpdate(projectRoot: string, inputFile: string) {
    const script = join(import.meta.dirname, "updateJournal.ts");
    return spawn("bun", [script, projectRoot, inputFile], { stdio: "inherit" });
}

// The holder takes the lock, tells the test, and then stays until the test kills it.
export function spawnLockHolder(lockFile: string) {
    const holderCode = `
        const { Database } = require("bun:sqlite");
        const lock = new Database(${JSON.stringify(lockFile)});
        lock.run("BEGIN EXCLUSIVE");
        console.log("held");
        setInterval(String, 1000);
    `;
    return spawn("bun", ["-e", holderCode], { stdio: ["ignore", "pipe", "inherit"] });
}

export function getLockFile(projectRoot: string): string {
    mkdirSync(getJournalFolder(projectRoot), { recursive: true });
    return join(getJournalFolder(projectRoot), "lock.sqlite");
}
