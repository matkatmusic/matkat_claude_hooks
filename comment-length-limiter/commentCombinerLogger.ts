// PostToolUse: record the edited file path in session state for the Stop hook.
import { existsSync, readFileSync } from "node:fs";
import { getSessionStatePath, readSessionState, updateSessionState } from "../shared/sessionState.ts";
import { getSetting } from "../shared/settings.ts";

function recordPathInFreshState(freshState: any, path: string): void {
    const freshEditedFiles = freshState.editedFiles ?? [];
    // another run of this hook can record the same path first
    const isRecordedInFreshState = freshEditedFiles.includes(path);
    if (!isRecordedInFreshState)
        freshState.editedFiles = [...freshEditedFiles, path];
}

function main(): void {
    const input = JSON.parse(readFileSync(0, "utf8"));
    const path = input.tool_input?.file_path;
    const pathIsString = typeof path === "string";
    const pathExists = pathIsString && existsSync(path);
    if (!pathExists)
        process.exit(0);

    const statePath = getSessionStatePath(input.transcript_path, getSetting(input, "CLAUDE_HOOKS_SESSION_STATE_DIR"));
    const state = readSessionState(statePath);
    const editedFiles = state.editedFiles ?? [];
    const isAlreadyRecorded = editedFiles.includes(path);
    if (!isAlreadyRecorded) {
        const recordPath = (freshState: any): void => recordPathInFreshState(freshState, path);
        updateSessionState(statePath, recordPath);
    }
}

if (import.meta.main) {
    main();
}
