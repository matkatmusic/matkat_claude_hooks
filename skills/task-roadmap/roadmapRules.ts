function getEntryKeys(): string[] {
    return ["taskNumber", "started", "session", "status", "branch", "lastUpdated", "blockedBy", "completed"];
}

function getSessionKeys(): string[] {
    return ["name", "workedOnTask"];
}

function getDateKeys(): string[] {
    return ["started", "lastUpdated", "completed"];
}

function getDatePattern(): RegExp {
    return /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
}

function getNumberPattern(): RegExp {
    return /\b\d+\b/g;
}

export type RawEntry = Record<string, unknown>;

export interface CheckContext {
    entries: RawEntry[];
    positions: Map<number, number>;
    openTaskNumbers: number[];
    failures: string[];
    proseLines: string[];
}

export function validateNoDuplicates(context: CheckContext): void {
    const seenTaskNumbers = new Set<number>();
    for (const entry of context.entries) {
        const isDuplicate = seenTaskNumbers.has(entry.taskNumber as number);
        if (isDuplicate)
            context.failures.push(`task ${entry.taskNumber}: duplicate taskNumber`);
        seenTaskNumbers.add(entry.taskNumber as number);
    }
}

function isSessionItemValid(sessionItem: RawEntry): boolean {
    const hasExactKeys = Object.keys(sessionItem).join(",") === getSessionKeys().join(",");
    const isNameString = typeof sessionItem.name === "string";
    const isWorkedOnTaskBoolean = typeof sessionItem.workedOnTask === "boolean";
    return hasExactKeys && isNameString && isWorkedOnTaskBoolean;
}

export function validateEntryShapes(context: CheckContext): void {
    for (const entry of context.entries) {
        const hasExactKeys = Object.keys(entry).join(",") === getEntryKeys().join(",");
        if (!hasExactKeys)
            context.failures.push(`task ${entry.taskNumber}: keys are not exactly ${getEntryKeys().join(", ")} in that order`);
        for (const sessionItem of entry.session as RawEntry[]) {
            const isValid = isSessionItemValid(sessionItem);
            if (!isValid)
                context.failures.push(`task ${entry.taskNumber}: session item must have exactly name (string) and workedOnTask (boolean)`);
        }
    }
}

export function validateDates(context: CheckContext): void {
    for (const entry of context.entries) {
        for (const dateKey of getDateKeys()) {
            const value = entry[dateKey];
            const isEmpty = value === "";
            const isDateFormat = getDatePattern().test(String(value));
            const isValid = isEmpty || isDateFormat;
            if (!isValid)
                context.failures.push(`task ${entry.taskNumber}: ${dateKey} is not YYYY-MM-DDTHH:MM:SSZ or empty`);
        }
    }
}

export function validateCoverage(context: CheckContext): void {
    for (const openTaskNumber of context.openTaskNumbers) {
        const hasElement = context.positions.has(openTaskNumber);
        if (!hasElement)
            context.failures.push(`task ${openTaskNumber}: open task has no element`);
    }
}

export function validateCompletedTimes(context: CheckContext): void {
    for (const entry of context.entries) {
        const isOpen = context.openTaskNumbers.includes(entry.taskNumber as number);
        const hasCompletedTime = entry.completed !== "";
        if (isOpen) {
            if (hasCompletedTime)
                context.failures.push(`task ${entry.taskNumber}: open task has a completed time`);
        }
        else {
            if (!hasCompletedTime)
                context.failures.push(`task ${entry.taskNumber}: closed task has no completed time`);
        }
    }
}

function validateIntegerBlocker(entry: RawEntry, index: number, context: CheckContext): void {
    const blockerNumber = entry.blockedBy as number;
    const blockerPosition = context.positions.get(blockerNumber);
    const isBlockerOpen = context.openTaskNumbers.includes(blockerNumber);
    if (blockerNumber === entry.taskNumber)
        context.failures.push(`task ${entry.taskNumber}: blockedBy points at itself`);
    if (!isBlockerOpen)
        context.failures.push(`task ${entry.taskNumber}: blockedBy ${blockerNumber} is not an open task`);
    if (blockerPosition === undefined)
        return;
    if (blockerPosition > index)
        context.failures.push(`task ${entry.taskNumber}: blockedBy ${blockerNumber} comes later in the array`);
}

function collectProseLines(entry: RawEntry, index: number, context: CheckContext): void {
    for (const numberMatch of String(entry.blockedBy).matchAll(getNumberPattern())) {
        const mentionedNumber = Number(numberMatch[0]);
        const mentionedPosition = context.positions.get(mentionedNumber);
        const isOpenMention = context.openTaskNumbers.includes(mentionedNumber);
        if (!isOpenMention)
            continue;
        if (mentionedPosition === undefined)
            continue;
        if (mentionedPosition > index)
            context.proseLines.push(`prose names later task: ${entry.taskNumber} -> ${mentionedNumber} | ${entry.blockedBy}`);
    }
}

export function validateBlockers(context: CheckContext): void {
    for (const [index, entry] of context.entries.entries()) {
        const isOpen = context.openTaskNumbers.includes(entry.taskNumber as number);
        if (!isOpen)
            continue;
        if (typeof entry.blockedBy === "number")
            validateIntegerBlocker(entry, index, context);
        if (typeof entry.blockedBy === "string")
            collectProseLines(entry, index, context);
    }
}
