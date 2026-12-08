import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Journal } from "./journalEntry.ts";
import { renderJournal } from "./renderJournal.ts";

export interface WeekFile {
    number: number;
    journal: Journal;
    isChanged: boolean;
}

export function getWeekStart(date: string): string {
    const day = new Date(`${date}T00:00:00Z`);
    const daysAfterMonday = (day.getUTCDay() + 6) % 7;
    day.setUTCDate(day.getUTCDate() - daysAfterMonday);
    return day.toISOString().slice(0, 10);
}

export function getWeekFileName(week: string, number: number, extension: "json" | "mmd"): string {
    return `journal-${week}-${number}.${extension}`;
}

function compareFileNumbers(first: WeekFile, second: WeekFile): number {
    return first.number - second.number;
}

export function readWeekFiles(folder: string, week: string): WeekFile[] {
    const namePattern = new RegExp(`^journal-${week}-(\\d+)\\.json$`);
    const files: WeekFile[] = [];
    for (const name of readdirSync(folder)) {
        const match = namePattern.exec(name);
        if (match) {
            const journal: Journal = JSON.parse(readFileSync(join(folder, name), "utf8"));
            files.push({ number: Number(match[1]), journal, isChanged: false });
        }
    }
    files.sort(compareFileNumbers);
    return files;
}

export function createWeekFile(files: WeekFile[]): WeekFile {
    const newestNumber = files[files.length - 1]?.number ?? 0;
    const file: WeekFile = { number: newestNumber + 1, journal: { days: [] }, isChanged: true };
    files.push(file);
    return file;
}

// Writes the newest file first, so a stopped run never loses a moved day.
export function writeChangedWeekFiles(folder: string, week: string, files: WeekFile[]): void {
    for (let index = files.length - 1; index >= 0; index -= 1) {
        const file = files[index];
        if (file.isChanged) {
            const dataFile = join(folder, getWeekFileName(week, file.number, "json"));
            writeFileSync(dataFile, `${JSON.stringify(file.journal, null, 4)}\n`);
            writeFileSync(join(folder, getWeekFileName(week, file.number, "mmd")), renderJournal(file.journal));
        }
    }
}
