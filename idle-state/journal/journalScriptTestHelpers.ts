// test-helpers
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildLogText, createFolder, createTwoDateLog } from "./journalTestHelpers.ts";
import type { HandoffState } from "./journalTypes.ts";

export function executeScript(projectRoot: string, state: HandoffState) {
    const folder = createFolder();
    const handoffPath = join(folder, "handoff.json");
    const chatLogPath = join(folder, "chat.jsonl");
    writeFileSync(handoffPath, JSON.stringify(state));
    writeFileSync(chatLogPath, buildLogText(createTwoDateLog()));
    const scriptPath = join(import.meta.dirname, "addJournalFromState.ts");
    // bun test sets its own time zone: the script must read the clock in that zone too
    const env = { ...process.env, TZ: Intl.DateTimeFormat().resolvedOptions().timeZone };
    // the current folder is not the project, so journal paths must come from the project root
    return spawnSync(process.execPath, [scriptPath, handoffPath, chatLogPath, projectRoot], { cwd: folder, env, encoding: "utf8" });
}

export function readJournalDiagrams(projectRoot: string): string {
    const journalFolder = join(projectRoot, ".claude_hooks", "journal");
    const names = readdirSync(journalFolder, { recursive: true, encoding: "utf8" });
    let diagrams = "";
    for (const name of names) {
        const isDiagram = name.endsWith(".mmd");
        if (isDiagram)
            diagrams += readFileSync(join(journalFolder, name), "utf8");
    }
    return diagrams;
}
