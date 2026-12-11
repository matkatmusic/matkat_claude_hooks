// test-helpers
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { getPromptsFolder } from "./fixWorkflowFolder.ts";
import { writeLapState } from "./lapState.ts";
import { buildLapState } from "./lapTestHelper.ts";

// A project folder with one lap in its state file and a prompts folder.
export function createLapProject(): string {
    const projectTop = mkdtempSync(`${tmpdir()}/check-lap-state-`);
    writeLapState(projectTop, buildLapState({ lapCount: 1 }));
    mkdirSync(getPromptsFolder(projectTop));
    return projectTop;
}
