#!/usr/bin/env bun
import { buildSubjectListForStatus, findTaskFolder, getTaskListIdNotSetReason, readPromptFromStdin, writeBlockDecision } from "../shared/sessionTasks.ts";

// UserPromptSubmit hook: /in-progress-task-list blocks the prompt and shows the subject of each in-progress session task.
function main(): void {
    const prompt = readPromptFromStdin();
    const firstWord = prompt.split(/\s/)[0];
    if (firstWord !== "/in-progress-task-list")
        process.exit(0);

    const taskFolder = findTaskFolder();
    if (taskFolder === undefined) {
        writeBlockDecision(getTaskListIdNotSetReason());
        process.exit(0);
    }
    writeBlockDecision(buildSubjectListForStatus(taskFolder, "in_progress"));
}

if (import.meta.main) {
    main();
}
