// test-helpers
import { readFileSync } from "node:fs";
import path from "node:path";
import { tmux_lib } from "./external/tmux_lib/tmuxLib.ts";
import { getHookFlushSeconds, type Row, type Session } from "./strangerConstants.ts";
import { getBogusModelId, getCancelRulePrompt, getExitNotice, getStandingRulePrompt, getToolDenyMessage } from "./strangerScenarioConstants.ts";
import { setEnablement } from "./strangerDispatch.ts";
import { addRow, findEvidence } from "./strangerEvidence.ts";
import { listFilesWithSuffix } from "./strangerHelpers.ts";
import { launchSession, readRecords } from "./strangerSession.ts";
import { executeFullTurn, executeTurn, getSessionModel, waitForIdleScreen, waitForRecordText } from "./strangerTurn.ts";

function readSittingEnd(bed: string, session: Session): number | "" {
    const statePath = path.join(bed, "state", `${session.id}.json`);
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    const sittings = state.sittings;
    return sittings[sittings.length - 1].end;
}

export function readSittingTurns(bed: string, session: Session): number {
    const statePath = path.join(bed, "state", `${session.id}.json`);
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    const sittings = state.sittings;
    return sittings[sittings.length - 1].turns;
}

// Returns true when the first /exit showed the notice and kept the session open.
function executeDenyExitRow(rows: Row[], session: Session, model: string | null): boolean {
    executeFullTurn(session, getStandingRulePrompt());
    tmux_lib.tmux_sendAndSubmit(session.name, "/exit");
    const sawDenyMessage = waitForRecordText(session, getToolDenyMessage(), 150);
    const wentIdle = waitForIdleScreen(session, 120);
    tmux_lib.sleep(getHookFlushSeconds());
    const firstRecords = readRecords(session);
    const denyEvidence = findEvidence(firstRecords, getToolDenyMessage());
    const sawExitNotice = JSON.stringify(firstRecords).includes(getExitNotice());
    const closedEarly = tmux_lib.tmux_waitForPaneClose(session.name, 1);
    const toolDenied = sawDenyMessage && denyEvidence !== undefined && !closedEarly;
    addRow(rows, 58, "idle-state (tool.call)", model, toolDenied, `model tried a tool during the state prompt: error in the tool result: ${denyEvidence !== undefined ? denyEvidence : "ABSENT"}; screen went idle: ${wentIdle ? "True" : "False"}`);
    return sawExitNotice && !closedEarly;
}

function listSessionStateFiles(bed: string, session: Session): string[] {
    const sessionPrefix = session.id.slice(0, 8);
    const stateFiles: string[] = [];
    for (const stateFile of listFilesWithSuffix(path.join(bed, "project", ".idleState"), ".json")) {
        const isThisSession = stateFile.includes(sessionPrefix);
        if (isThisSession) {
            stateFiles.push(stateFile);
        }
    }
    return stateFiles;
}

function executeCancelExitRow(rows: Row[], session: Session, bed: string, model: string | null, keptOpen: boolean): void {
    executeFullTurn(session, getCancelRulePrompt());
    tmux_lib.tmux_sendAndSubmit(session.name, "/exit");
    const hasExited = tmux_lib.tmux_waitForPaneClose(session.name, 180);
    tmux_lib.sleep(getHookFlushSeconds());
    const stateFiles = listSessionStateFiles(bed, session);
    const exitOk = keptOpen && stateFiles.length > 0 && hasExited;
    addRow(rows, 59, "idle-state (command.run)", model, exitOk, `first /exit showed the notice and kept the session open: ${keptOpen ? "True" : "False"}; state files for this session: ${stateFiles.length}; second /exit closed the pane: ${hasExited ? "True" : "False"}`);
}

// Row 57: a nonexistent model name fails every turn, so only StopFailure can count turns.
export function executeStopFailureRow(rows: Row[], bed: string, config: string): void {
    const clone = path.join(bed, "claude_hooks");
    setEnablement(clone, "turnCounter", "StopFailure", false);
    const session = launchSession(getBogusModelId(), bed, config);
    executeTurn(session, "say hi");
    const turnsOff = readSittingTurns(bed, session);
    setEnablement(clone, "turnCounter", "StopFailure", true);
    executeTurn(session, "say hi again");
    const turnsOn = readSittingTurns(bed, session);
    tmux_lib.tmux_killPane(session.name);
    const countOk = turnsOff === 0 && turnsOn === 1;
    addRow(rows, 57, "turnCounter (StopFailure)", null, countOk, `failed turn with StopFailure off: counted turns ${turnsOff}; failed turn with StopFailure on: counted turns ${turnsOn}`);
}

// Rows 56, 58, 59: the state prompt denies tool calls, /exit writes the state file, SessionEnd fires.
export function executeExitRows(rows: Row[], session: Session, bed: string): void {
    const model = getSessionModel(session);
    const keptOpen = executeDenyExitRow(rows, session, model);
    executeCancelExitRow(rows, session, bed, model, keptOpen);
    const endTime = readSittingEnd(bed, session);
    const hasEndTime = endTime !== "";
    addRow(rows, 56, "turnCounter (SessionEnd)", model, hasEndTime, `session state file after exit: end time ${hasEndTime ? "set (" + endTime + ")" : "EMPTY"}`);
}
