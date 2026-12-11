// test-helpers
import type { TestContext } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTemporaryFolder, launchPane } from "./chatTestHelpers.ts";

export function waitForFileToExist(file: string): void {
    for (let waited = 0; waited < 50; waited++) {
        const fileExists = existsSync(file);
        if (fileExists)
            break;
        spawnSync("sleep", ["0.1"]);
    }
    assert.equal(existsSync(file), true);
}

export function getFirstPromptLine(screenText: string): string | undefined {
    const promptLines: string[] = [];
    for (const screenLine of screenText.split("\n")) {
        const startsWithPrompt = screenLine.startsWith("❯");
        if (startsWithPrompt)
            promptLines.push(screenLine);
    }
    return promptLines[0];
}

export function launchFakeChatAndWaitUntilItRuns(t: TestContext, paneName: string, programFileName: string, programText: string, markerFileName: string): { pane: string; markerFile: string } {
    const testFolder = createTemporaryFolder();
    const markerFile = join(testFolder, markerFileName);
    const programFile = join(testFolder, programFileName);
    writeFileSync(programFile, programText);
    const { pane } = launchPane(t, paneName, ["node", programFile, markerFile]);
    waitForFileToExist(markerFile);
    return { pane, markerFile };
}
