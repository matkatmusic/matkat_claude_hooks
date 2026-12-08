import { buildSubjectListForStatus } from "../shared/sessionTasks.ts";

// const NO_PENDING_TASKS_LINE = "No pending tasks.";
// const NO_IN_PROGRESS_TASKS_LINE = "No in progress tasks.";

/* disabled: the message lists only this chat's commits, with no task filter
function listNewCommits(folder: string, sinceSeconds: number): string {
    return execFileSync("git", ["-C", folder, "log", "--all", `--since=@${sinceSeconds}`, "--name-only", "--format=commit %h %s"], { encoding: "utf8" }).trim();
}

function buildNewCommitsText(repoFolder: string, sinceSeconds: number): string {
    const sections: string[] = [];
    const repoCommits = listNewCommits(repoFolder, sinceSeconds);
    if (repoCommits !== "")
        sections.push(repoCommits);
    for (const submodulePath of listSubmodulePaths(repoFolder)) {
        const submoduleCommits = listNewCommits(`${repoFolder}/${submodulePath}`, sinceSeconds);
        if (submoduleCommits !== "")
            sections.push(`Submodule ${submodulePath}:\n${submoduleCommits}`);
    }
    return sections.join("\n\n");
}


type CommitEntry = { hash: string; message: string };

function listNewCommitEntries(folder: string, sinceSeconds: number): CommitEntry[] {
    const output = execFileSync("git", ["-C", folder, "log", "--all", `--since=@${sinceSeconds}`, "-z", "--format=%h%n%B"], { encoding: "utf8" });
    const entries: CommitEntry[] = [];
    for (const rawEntry of output.split("\0")) {
        const entry = rawEntry.replace(/^\n+/, "");
        if (entry === "")
            continue;
        const firstNewlineIndex = entry.indexOf("\n");
        if (firstNewlineIndex === -1) {
            entries.push({ hash: entry, message: "" });
            continue;
        }
        entries.push({ hash: entry.slice(0, firstNewlineIndex), message: entry.slice(firstNewlineIndex + 1) });
    }
    return entries;
}

function readTaskNumbersOfCommitMessage(message: string): number[] {
    const trimmedMessage = message.trim();
    if (!trimmedMessage.startsWith("{"))
        return [];
    const parsedMessage = JSON.parse(trimmedMessage);
    return parsedMessage.tasks;
}

function readSubjectOfCommitMessage(message: string): string {
    const trimmedMessage = message.trim();
    if (!trimmedMessage.startsWith("{"))
        return trimmedMessage.split("\n")[0];
    const parsedMessage = JSON.parse(trimmedMessage);
    return parsedMessage.subject;
}

function buildNewCommitLinesText(repoFolder: string, sinceSeconds: number): string {
    const sections: string[] = [];
    const repoLines: string[] = [];
    for (const entry of listNewCommitEntries(repoFolder, sinceSeconds))
        repoLines.push(`commit ${entry.hash} ${readSubjectOfCommitMessage(entry.message)}`);
    if (repoLines.length > 0)
        sections.push(repoLines.join("\n"));
    for (const submodulePath of listSubmodulePaths(repoFolder)) {
        const submoduleLines: string[] = [];
        for (const entry of listNewCommitEntries(`${repoFolder}/${submodulePath}`, sinceSeconds))
            submoduleLines.push(`commit ${entry.hash} ${readSubjectOfCommitMessage(entry.message)}`);
        if (submoduleLines.length > 0)
            sections.push(`Submodule ${submodulePath}:\n${submoduleLines.join("\n")}`);
    }
    return sections.join("\n\n");
}


function listTaskNumbersInCommitMessages(repoFolder: string, sinceSeconds: number): Set<number> {
    const taskNumbers = new Set<number>();
    const folders = [repoFolder];
    for (const submodulePath of listSubmodulePaths(repoFolder))
        folders.push(`${repoFolder}/${submodulePath}`);
    for (const folder of folders) {
        for (const entry of listNewCommitEntries(folder, sinceSeconds)) {
            for (const taskNumber of readTaskNumbersOfCommitMessage(entry.message))
                taskNumbers.add(taskNumber);
        }
    }
    return taskNumbers;
}

function buildNamedOpenTasksText(taskFolder: string, taskNumbers: Set<number>): string {
    const pendingLines = buildSubjectListForStatus(taskFolder, "pending");
    const inProgressLines = buildSubjectListForStatus(taskFolder, "in_progress");
    const sections: string[] = [];
    if (pendingLines !== NO_PENDING_TASKS_LINE) {
        const namedPendingLines: string[] = [];
        for (const line of pendingLines.split("\n")) {
            const taskNumber = Number(line.slice(1, line.indexOf(" ")));
            if (taskNumbers.has(taskNumber))
                namedPendingLines.push(line);
        }
        if (namedPendingLines.length > 0)
            sections.push(`Pending:\n${namedPendingLines.join("\n")}`);
    }
    if (inProgressLines !== NO_IN_PROGRESS_TASKS_LINE) {
        const namedInProgressLines: string[] = [];
        for (const line of inProgressLines.split("\n")) {
            const taskNumber = Number(line.slice(1, line.indexOf(" ")));
            if (taskNumbers.has(taskNumber))
                namedInProgressLines.push(line);
        }
        if (namedInProgressLines.length > 0)
            sections.push(`In progress:\n${namedInProgressLines.join("\n")}`);
    }
    return sections.join("\n");
}

// */

export function buildOpenTasksText(taskFolder: string): string {
    const noPendingTasksLine = "No pending tasks.";
    const noInProgressTasksLine = "No in progress tasks.";
    const pendingLines = buildSubjectListForStatus(taskFolder, "pending");
    const inProgressLines = buildSubjectListForStatus(taskFolder, "in_progress");
    const sections: string[] = [];
    if (pendingLines !== noPendingTasksLine)
        sections.push(`Pending:\n${pendingLines}`);
    if (inProgressLines !== noInProgressTasksLine)
        sections.push(`In progress:\n${inProgressLines}`);
    return sections.join("\n");
}
