#!/usr/bin/env bun
import { buildSubjectListForStatus, findTaskFolder, getTaskListIdNotSetReason, readPromptFromStdin, writeBlockDecision } from "../shared/sessionTasks.ts";

// UserPromptSubmit hook: /pending-task-list blocks the prompt and shows the subject of each pending session task.
function main(): void {
    const prompt = readPromptFromStdin();
    const firstWord = prompt.split(/\s/)[0];
    if (firstWord !== "/pending-task-list")
        process.exit(0);

    const taskFolder = findTaskFolder();
    if (taskFolder === undefined) {
        writeBlockDecision(getTaskListIdNotSetReason());
        process.exit(0);
    }
    writeBlockDecision(buildSubjectListForStatus(taskFolder, "pending"));
}

if (import.meta.main) {
    main();
}
