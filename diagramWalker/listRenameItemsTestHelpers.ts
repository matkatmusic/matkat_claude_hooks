// test-helpers Same-name messages, and a committed repo with two Python functions of one name.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { createRepo } from "../skills/clear-debt-ratchet/renameDebtTestHelper.ts";
import type { FunctionNamePick } from "../skills/clear-debt-ratchet/applyFunctionNamePicks.ts";
import { executeDebtCommand } from "./debtCommandsTestHelpers.ts";

export function buildSameNameMessage(name: string, place: string): string {
    return `Two functions have the name \`${name}\`. The other is at ${place}. Give this function a name that no other function has.`;
}

export function createCommittedTwinRepo(): string {
    const repo = createRepo({
        "twinA.py": "def getValue():\n    return 1\n",
        "twinB.py": "def getValue():\n    return 2\n",
        "callerA.py": "from twinA import getValue\n\n\ndef readFirstValue():\n    return getValue()\n",
        "callerB.py": "from twinB import getValue\n\n\ndef readSecondValue():\n    return getValue()\n",
    });
    spawnSync("git", ["add", "."], { cwd: repo });
    spawnSync("git", ["commit", "-qm", "twins"], { cwd: repo });
    return repo;
}

export function findTwinDebtLog(repo: string): string {
    const run = executeDebtCommand("findDebtLog.ts", [repo]);
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
}

// Each printed line gives the path, the line and the old name of one pick.
export function buildTwinPicks(listText: string): FunctionNamePick[] {
    const newNames: Record<string, string> = { "twinA.py": "getFirstValue", "twinB.py": "getSecondValue" };
    const picks: FunctionNamePick[] = [];
    for (const text of listText.trim().split("\n")) {
        const [, path, line, oldName] = text.match(/^(.+?):(\d+): Two functions have the name: (\w+)\./)!;
        picks.push({ path, oldName, newName: newNames[path.split("/").at(-1)!], line: Number(line) });
    }
    return picks;
}
