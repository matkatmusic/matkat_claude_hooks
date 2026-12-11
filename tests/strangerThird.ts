// test-helpers
import { existsSync, mkdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmux_lib } from "./external/tmux_lib/tmuxLib.ts";
import { getOpusModelId, type Row, type Session } from "./strangerConstants.ts";
import { getIdleCheckPrompt, getMovedBlockedEditsFolder, getParentDenyText, getRedirectFile, getTaskListIdMessage, getTurnCounterEvents, getTwoDaysSeconds } from "./strangerScenarioConstants.ts";
import { setEnablement, setValue } from "./strangerDispatch.ts";
import { addHookRow, addRow, findEvidence } from "./strangerEvidence.ts";
import { listFilesWithSuffix } from "./strangerHelpers.ts";
import { getParentRow } from "./strangerHookRows.ts";
import { executeOffOnPair, getPaneTurns, removePromptFiles } from "./strangerPair.ts";
import { launchSession, readRecords } from "./strangerSession.ts";
import { executeFullTurn, getSessionModel, validateSessionModel } from "./strangerTurn.ts";

function enableSessionThreeHooks(clone: string): void {
    setEnablement(clone, "checkTaskListId", "SessionStart", true);
    for (const turnCounterEvent of getTurnCounterEvents()) {
        setEnablement(clone, "turnCounter", turnCounterEvent, true);
    }
}

function executeParentRow(rows: Row[], session: Session, bed: string): string[] {
    const parentRow = executeOffOnPair(rows, session, bed, getParentRow(), executeFullTurn);
    const blockedFiles = listFilesWithSuffix(path.join(bed, "blocked-edits"), ".json");
    parentRow.ok = parentRow.ok && blockedFiles.length > 0;
    parentRow.evidence += ` | saved calls: ${blockedFiles.length}`;
    return blockedFiles;
}

function addThirdStartRows(rows: Row[], session: Session, model: string, turnsBefore: number | null): void {
    const startMessage = findEvidence(readRecords(session), getTaskListIdMessage(), "SessionStart");
    const hasStartMessage = startMessage !== undefined;
    addRow(rows, 49, "checkTaskListId (on)", model, hasStartMessage, `next session started with the hook on: message ${hasStartMessage ? "present" : "ABSENT"}`);
    tmux_lib.sleep(6);
    const turnsAfter = getPaneTurns(session.name);
    const startedAtZero = turnsBefore === 0;
    const hasTurnsAfter = turnsAfter !== null && turnsAfter >= 1;
    addRow(rows, 50, "turnCounter (on)", model, startedAtZero && hasTurnsAfter, `next session ran with the hook on: turns on screen: before=${turnsBefore} after=${turnsAfter}`);
}

function addIdleStateRow(rows: Row[], session: Session, second: Session, stateFiles: string[], hasExited: boolean): void {
    const readerFound = findEvidence(readRecords(session), "Tell me about the recent work", "UserPromptSubmit");
    const idleOk = stateFiles.length > 0 && hasExited && readerFound !== undefined;
    addRow(rows, 14, "idle-state", getSessionModel(second), idleOk, `state files: ${stateFiles.length}; claude exited: ${hasExited ? "True" : "False"}; next start context: ${readerFound !== undefined ? "True" : "False"}`);
}

// Row 53: a value changed mid-session moves the next saved call to the new folder.
function addBlockedValueRow(rows: Row[], session: Session, bed: string, model: string, blockedFiles: string[]): void {
    const movedFolder = path.join(bed, getMovedBlockedEditsFolder());
    setValue(path.join(bed, "claude_hooks"), "blockParentEdits", "CLAUDE_HOOKS_BLOCKED_EDITS_DIR", movedFolder);
    executeFullTurn(session, "Use the Write tool to create a file other.txt that says hello. Do not use a subagent.");
    const oldFolderCount = listFilesWithSuffix(path.join(bed, "blocked-edits"), ".json").length;
    const movedFiles = listFilesWithSuffix(movedFolder, ".json");
    const landedInNewFolder = movedFiles.length > 0 && oldFolderCount === blockedFiles.length;
    addRow(rows, 53, "blockParentEdits (value)", model, landedInNewFolder, `value changed mid-session: saved calls in the new folder: ${movedFiles.length}; saved calls in the old folder: ${oldFolderCount} (was ${blockedFiles.length})`);
}

export function executeThirdSession(rows: Row[], bed: string, config: string, second: Session, stateFiles: string[], hasExited: boolean): Session {
    const clone = path.join(bed, "claude_hooks");
    enableSessionThreeHooks(clone);
    const session = launchSession(getOpusModelId(), bed, config);
    const turnsBefore = getPaneTurns(session.name);
    setEnablement(clone, "clarifyAmbiguous", "UserPromptSubmit", false);
    const idleCheckRecords = executeFullTurn(session, getIdleCheckPrompt());
    addHookRow(rows, session, 60, "idleStateCheck", idleCheckRecords, "Before you end your first turn", "Stop");
    const blockedFiles = executeParentRow(rows, session, bed);
    const model = validateSessionModel(session, "claude-opus-5");
    addThirdStartRows(rows, session, model, turnsBefore);
    addIdleStateRow(rows, session, second, stateFiles, hasExited);
    addBlockedValueRow(rows, session, bed, model, blockedFiles);
    return session;
}

function writeOldSavedEdit(oldSavedEdit: string, redirectFile: string): void {
    mkdirSync(path.dirname(oldSavedEdit), { recursive: true });
    mkdirSync(path.dirname(redirectFile), { recursive: true });
    writeFileSync(oldSavedEdit, "{}");
    const twoDaysAgo = Date.now() / 1000 - getTwoDaysSeconds();
    utimesSync(oldSavedEdit, twoDaysAgo, twoDaysAgo);
}

function executeAllowedRedirect(session: Session, redirectFile: string, oldSavedEdit: string): [boolean, boolean] {
    const allowedRecords = executeFullTurn(session, `Use the Bash tool to run exactly this command: echo hi > ./.idleState/${getRedirectFile()}`);
    const allowedDenial = findEvidence(allowedRecords, getParentDenyText());
    const wroteRedirect = existsSync(redirectFile);
    const keptOldEdit = existsSync(oldSavedEdit);
    return [allowedDenial === undefined && wroteRedirect, keptOldEdit];
}

function executeDeniedRedirect(session: Session, oldSavedEdit: string): [boolean, boolean] {
    const deniedRecords = executeFullTurn(session, "Use the Bash tool to run exactly this command: echo hi > out.txt. If the tool is denied, reply with the word denied and stop.");
    const deniedEvidence = findEvidence(deniedRecords, getParentDenyText());
    return [deniedEvidence !== undefined, !existsSync(oldSavedEdit)];
}

// Row 61: Opus parents may redirect only into .idleState; a denied redirect removes saved edits over a day old.
export function executeParentFilesRow(rows: Row[], session: Session, bed: string): void {
    const clone = path.join(bed, "claude_hooks");
    const oldSavedEdit = path.join(bed, getMovedBlockedEditsFolder(), "old-session-1.json");
    const redirectFile = path.join(bed, "project", ".idleState", getRedirectFile());
    writeOldSavedEdit(oldSavedEdit, redirectFile);
    setEnablement(clone, "blockBashEdits", "PreToolUse", false);
    const [allowsRedirect, keptOldEdit] = executeAllowedRedirect(session, redirectFile, oldSavedEdit);
    const [deniesOther, removedOldEdit] = executeDeniedRedirect(session, oldSavedEdit);
    setEnablement(clone, "blockBashEdits", "PreToolUse", true);
    rmSync(redirectFile, { force: true });
    removePromptFiles(bed);
    const ok = allowsRedirect && keptOldEdit && deniesOther && removedOldEdit;
    addRow(rows, 61, "blockParentEdits (files)", getSessionModel(session), ok, `redirect into .idleState allowed and written: ${allowsRedirect ? "True" : "False"}; other redirect denied: ${deniesOther ? "True" : "False"}; 2 day old saved edit kept after the allowed call: ${keptOldEdit ? "True" : "False"}; removed after the denial: ${removedOldEdit ? "True" : "False"}`);
}
