// Use: bun updateJournal.ts <full project root path> <input.json>. Adds entries to the week journal, redraws diagrams.
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { addToJournal, renameSession } from "./addToJournal.ts";
import { validateAddition } from "./journalEntry.ts";
import type { JournalAddition, JournalSession } from "./journalEntry.ts";
import { filterNewEntries, selectWeekFile } from "./selectWeekFile.ts";
import { getWeekStart, readWeekFiles, writeChangedWeekFiles } from "./weekFileStore.ts";
import type { WeekFile } from "./weekFileStore.ts";

function getLockWaitMilliseconds(): number {
    return 30000;
}

function renameInWeekFiles(files: WeekFile[], session: JournalSession): void {
    for (const file of files) {
        const isRenamed = renameSession(file.journal, session);
        if (isRenamed)
            file.isChanged = true;
    }
}

function addToWeekFiles(folder: string, addition: JournalAddition): void {
    const week = getWeekStart(addition.date);
    const files = readWeekFiles(folder, week);
    const newEntries = filterNewEntries(files, addition);
    if (newEntries.length === 0)
        return;
    renameInWeekFiles(files, addition.session);
    const targetFile = selectWeekFile(files, week, addition.date);
    addToJournal(targetFile.journal, { date: addition.date, session: { ...addition.session, items: newEntries } });
    targetFile.isChanged = true;
    writeChangedWeekFiles(folder, week, files);
}

// The folder lock failed: Bun's recursive mkdirSync throws EEXIST when another run changes the folder.

// The database lock waits for other runs. The system frees it when a run is killed.
function createFolderLock(folder: string): Database {
    const lock = new Database(join(folder, "lock.sqlite"));
    lock.run(`PRAGMA busy_timeout = ${getLockWaitMilliseconds()}`);
    lock.run("BEGIN EXCLUSIVE");
    return lock;
}

function validateProjectRoot(projectRoot: string): void {
    const isFullPath = isAbsolute(projectRoot);
    if (!isFullPath)
        throw new Error(`the project root must be a full path: ${projectRoot}`);
    const isFound = existsSync(projectRoot);
    if (!isFound)
        throw new Error(`the project root does not exist: ${projectRoot}`);
}

export function updateJournalFiles(projectRoot: string, inputFile: string): void {
    validateProjectRoot(projectRoot);
    const addition: JournalAddition = JSON.parse(readFileSync(inputFile, "utf8"));
    validateAddition(addition);
    const folder = join(projectRoot, ".claude_hooks", "journal");
    mkdirSync(folder, { recursive: true });
    using lock = createFolderLock(folder);
    addToWeekFiles(folder, addition);
}

function main(): void {
    const [projectRoot, inputFile] = process.argv.slice(2);
    updateJournalFiles(projectRoot, inputFile);
}

if (import.meta.main) {
    main();
}
