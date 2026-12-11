// test-helpers
import { rmSync } from "node:fs";
import path from "node:path";
import { tmux_lib } from "./external/tmux_lib/tmuxLib.ts";
import { type HookRow, type Row, type Session, type TurnRunner, getTurnsPattern } from "./strangerConstants.ts";
import { getPromptFiles, getRemakeNote, getRemakeRows } from "./strangerScenarioConstants.ts";
import { setEnablement } from "./strangerDispatch.ts";
import { addRow, findEvidence } from "./strangerEvidence.ts";
import { getSessionModel } from "./strangerTurn.ts";

export function removePromptFiles(bed: string): void {
    for (const promptFile of getPromptFiles()) {
        rmSync(path.join(bed, "project", promptFile), { force: true });
    }
}

function formatOffOnEvidence(offFound: string | undefined, onFound: string | undefined): string {
    return `hook off: message ${offFound === undefined ? "absent" : "PRESENT"}; hook on: message ${onFound !== undefined ? "present" : "ABSENT"}: ${onFound !== undefined ? onFound : ""}`;
}

// Same prompt twice: hook off must show no message, hook on must show it. Returns the added row.
export function executeOffOnPair(rows: Row[], session: Session, bed: string, hookRow: HookRow, runTurn: TurnRunner): Row {
    const [number, hook, prompt, needle, event] = hookRow;
    const clone = path.join(bed, "claude_hooks");
    const enablementEvent = event ?? "PreToolUse";
    setEnablement(clone, hook, enablementEvent, false);
    const offFound = findEvidence(runTurn(session, prompt), needle, event);
    removePromptFiles(bed);
    setEnablement(clone, hook, enablementEvent, true);
    const onPrompt = getRemakeRows().includes(number) ? getRemakeNote() + prompt : prompt;
    const onFound = findEvidence(runTurn(session, onPrompt), needle, event);
    const switchOk = offFound === undefined && onFound !== undefined;
    addRow(rows, number, hook, getSessionModel(session), switchOk, formatOffOnEvidence(offFound, onFound));
    return rows[rows.length - 1]!;
}

export function getPaneTurns(name: string): number | null {
    const found = getTurnsPattern().exec(tmux_lib.tmux_capturePane(name));
    if (found === null) {
        return null;
    }
    return Number(found[1]);
}
