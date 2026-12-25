// Reads a .mmd diagram: the blocks, their classes and notes, and the arrows.
export enum BlockClass {
    Enter = "Enter",
    Command = "Command",
    AgentTask = "Agent-task",
    Call = "Call",
    Decision = "Decision",
    YesPath = "Yes-path",
    NoPath = "No-path",
    NoFitPath = "None-fit-path",
    ExitComplete = "Exit-complete",
    ExitStopped = "Exit-stopped",
}

export enum Keyword {
    Needs = "needs",
    Run = "run",
    Arg = "arg",
    ArgOff = "arg-off",
    Saves = "saves",
    Limit = "limit",
    Forgets = "forgets",
    Do = "do",
    Prompt = "prompt",
    Check = "check",
    Ask = "ask",
    Call = "call",
    Passes = "passes",
    Result = "result",
    Returns = "returns",
}

export type BlockNotes = Partial<Record<Keyword, string>>;

export interface Block {
    id: string;
    label: string;
    className: BlockClass;
    notes: BlockNotes;
    nextIds: string[];
    enabled: boolean;
    routeWhenDisabled?: string;
}

export interface Diagram {
    blocks: Record<string, Block>;
    enterId: string;
}

function readKeyword(line: string): Keyword | undefined {
    for (const keyword of Object.values(Keyword)) {
        if (line.startsWith(`${keyword}:`))
            return keyword;
    }
    return undefined;
}

// function appendNoteLine(notes: BlockNotes, keyword: Keyword | null, line: string): void {
//     if (keyword === null)
//         throw new Error(`The note line has no keyword: ${line}`);
//     notes[keyword] += `\n${line}`;
// }

function isArgKeyword(keyword: Keyword): boolean {
    return keyword === Keyword.Arg || keyword === Keyword.ArgOff;
}

// Each arg: line is one argument. The note value holds one arg on each line.
function storeArgLine(notes: BlockNotes, keyword: Keyword, text: string): void {
    const argText = (text.startsWith(" ") ? text.slice(1) : text).trimEnd();
    const oldValue = notes[keyword];
    notes[keyword] = oldValue === undefined ? argText : `${oldValue}\n${argText}`;
}

function storeKeywordLine(notes: BlockNotes, keyword: Keyword, line: string): void {
    const text = line.slice(keyword.length + 1);
    if (isArgKeyword(keyword))
        storeArgLine(notes, keyword, text);
    else
        notes[keyword] = text.trim();
}

// A line with no keyword continues the line before it. After an arg: line it is a stray line.
function addNoteLine(notes: BlockNotes, strayLines: string[], line: string, lastKeyword: Keyword | null): Keyword | null {
    const keyword = readKeyword(line);
    if (keyword !== undefined)
        storeKeywordLine(notes, keyword, line);
    else if (lastKeyword === null || isArgKeyword(lastKeyword))
        strayLines.push(line);
    else
        notes[lastKeyword] += `\n${line}`;
    return keyword ?? lastKeyword;
}

// Turned off: the arg: lines need their own store.
// function addNoteLine(notes: BlockNotes, strayLines: string[], line: string, lastKeyword: Keyword | null): Keyword | null {
//     const keyword = readKeyword(line);
//     if (keyword !== undefined)
//         notes[keyword] = line.slice(keyword.length + 1).trim();
//     else if (lastKeyword === null)
//         strayLines.push(line);
//     else
//         notes[lastKeyword] += `\n${line}`;
//     return keyword ?? lastKeyword;
// }

export function parseNoteLines(note: string): { notes: BlockNotes; strayLines: string[] } {
    const notes: BlockNotes = {};
    const strayLines: string[] = [];
    let lastKeyword: Keyword | null = null;
    const noteLines = note === "" ? [] : note.split("<br/>");
    for (const line of noteLines)
        lastKeyword = addNoteLine(notes, strayLines, line, lastKeyword);
    return { notes, strayLines };
}

function parseNoteText(note: string): BlockNotes {
    const { notes, strayLines } = parseNoteLines(note);
    if (strayLines.length > 0)
        throw new Error(`The note line has no keyword: ${strayLines[0]}`);
    return notes;
}

// A needs: name can hold a default: debtOrder=fileLevelFirst.
export function listNeedsNames(text: string): string[] {
    const names: string[] = [];
    for (const entry of parseNameList(text))
        names.push(entry.split("=")[0].trim());
    return names;
}

export function parseNameList(text: string): string[] {
    const names: string[] = [];
    for (const part of text.split(",")) {
        const name = part.trim();
        if (name !== "")
            names.push(name);
    }
    return names;
}

function readLabels(lines: string[]): Record<string, string> {
    const labelsById: Record<string, string> = {};
    for (const line of lines) {
        const match = line.match(/^\s+(\w+)(?:\[|\{\{)"(.*)"(?:\]|\}\})$/);
        if (match !== null)
            labelsById[match[1]] = match[2];
    }
    return labelsById;
}

function readNotes(lines: string[]): Record<string, string> {
    const notesById: Record<string, string> = {};
    for (const line of lines) {
        const match = line.match(/^\s+%% ==props==: (.*)$/);
        if (match === null)
            continue;
        const props = JSON.parse(match[1]);
        notesById[props.blockId] = props.note ?? "";
    }
    return notesById;
}

interface EnabledProps {
    enabled: boolean;
    routeWhenDisabled?: unknown;
}

// The editor writes "enabled":false in the props line of a disabled block. A block with no enabled key is enabled.
function readEnabledProps(lines: string[]): Record<string, EnabledProps> {
    const enabledPropsById: Record<string, EnabledProps> = {};
    for (const line of lines) {
        const match = line.match(/^\s+%% ==props==: (.*)$/);
        if (match === null)
            continue;
        const props = JSON.parse(match[1]);
        const isBooleanOrAbsent = props.enabled === undefined || typeof props.enabled === "boolean";
        if (!isBooleanOrAbsent)
            throw new Error(`Block ${props.blockId} has the enabled value ${JSON.stringify(props.enabled)}: the allowed values are true and false`);
        enabledPropsById[props.blockId] = { enabled: props.enabled !== false, routeWhenDisabled: props.routeWhenDisabled };
    }
    return enabledPropsById;
}

function validateRouteWhenDisabledIsText(id: string, routeWhenDisabled: unknown): string | undefined {
    const isOtherThanText = routeWhenDisabled !== undefined && typeof routeWhenDisabled !== "string";
    if (isOtherThanText)
        throw new Error(`Block ${id} has a routeWhenDisabled that is not a text: ${JSON.stringify(routeWhenDisabled)}`);
    return routeWhenDisabled;
}

function readNextIds(lines: string[]): Record<string, string[]> {
    const nextIdsById: Record<string, string[]> = {};
    for (const line of lines) {
        const match = line.match(/^\s+(\w+) --> (\w+)$/);
        if (match === null)
            continue;
        nextIdsById[match[1]] ??= [];
        nextIdsById[match[1]].push(match[2]);
    }
    return nextIdsById;
}

function readClassNames(lines: string[]): Record<string, string> {
    const classNamesById: Record<string, string> = {};
    for (const line of lines) {
        const match = line.match(/^\s*class ([\w,]+) ([\w-]+)$/);
        if (match === null)
            continue;
        for (const id of match[1].split(","))
            classNamesById[id] = match[2];
    }
    return classNamesById;
}

function readClassNameLists(lines: string[]): Record<string, string[]> {
    const classNamesById: Record<string, string[]> = {};
    for (const line of lines) {
        const match = line.match(/^\s*class ([\w,]+) ([\w-]+)$/);
        if (match === null)
            continue;
        for (const id of match[1].split(",")) {
            classNamesById[id] ??= [];
            classNamesById[id].push(match[2]);
        }
    }
    return classNamesById;
}

function validateClassName(id: string, className: string | undefined): BlockClass {
    const isKnown = Object.values(BlockClass).includes(className as BlockClass);
    if (!isKnown)
        throw new Error(`Block ${id} has unknown class ${className}`);
    return className as BlockClass;
}

function findEnterId(blocks: Record<string, Block>): string {
    const enterIds: string[] = [];
    for (const block of Object.values(blocks)) {
        if (block.className === BlockClass.Enter)
            enterIds.push(block.id);
    }
    if (enterIds.length !== 1)
        throw new Error(`The diagram needs exactly one Enter block, and has ${enterIds.length}`);
    return enterIds[0];
}

export interface RawBlock {
    id: string;
    label: string;
    classNames: string[];
    notes: BlockNotes;
    strayLines: string[];
    nextIds: string[];
    enabled: boolean;
    routeWhenDisabled?: unknown;
}

export interface RawDiagram {
    blocks: Record<string, RawBlock>;
    unlabeledIds: string[];
}

export function isBlockOfClass(block: RawBlock | undefined, className: BlockClass): boolean {
    if (block === undefined)
        return false;
    return block.classNames.includes(className);
}

function listUnlabeledIds(labels: Record<string, string>, nextIds: Record<string, string[]>): string[] {
    const unlabeledIds: string[] = [];
    for (const [fromId, toIds] of Object.entries(nextIds)) {
        for (const id of [fromId, ...toIds]) {
            const isUnlabeled = labels[id] === undefined;
            if (isUnlabeled && !unlabeledIds.includes(id))
                unlabeledIds.push(id);
        }
    }
    return unlabeledIds;
}

// Reads a diagram without checking it, so the verifier can report each problem.
export function parseDiagramLoosely(text: string): RawDiagram {
    const lines = text.split("\n");
    const labels = readLabels(lines);
    const notes = readNotes(lines);
    const nextIds = readNextIds(lines);
    const classNames = readClassNameLists(lines);
    const enabledProps = readEnabledProps(lines);
    const blocks: Record<string, RawBlock> = {};
    for (const [id, label] of Object.entries(labels)) {
        const { notes: blockNotes, strayLines } = parseNoteLines(notes[id] ?? "");
        const { enabled, routeWhenDisabled } = enabledProps[id] ?? { enabled: true };
        blocks[id] = { id, label, classNames: classNames[id] ?? [], notes: blockNotes, strayLines, nextIds: nextIds[id] ?? [], enabled, routeWhenDisabled };
    }
    return { blocks, unlabeledIds: listUnlabeledIds(labels, nextIds) };
}

export function parseDiagram(text: string): Diagram {
    const lines = text.split("\n");
    const labels = readLabels(lines);
    const notes = readNotes(lines);
    const nextIds = readNextIds(lines);
    const classNames = readClassNames(lines);
    const enabledProps = readEnabledProps(lines);
    const blocks: Record<string, Block> = {};
    for (const [id, label] of Object.entries(labels)) {
        const className = validateClassName(id, classNames[id]);
        const { enabled, routeWhenDisabled } = enabledProps[id] ?? { enabled: true };
        // blocks[id] = { id, label, className, notes: parseNoteText(notes[id] ?? ""), nextIds: nextIds[id] ?? [] };
        blocks[id] = { id, label, className, notes: parseNoteText(notes[id] ?? ""), nextIds: nextIds[id] ?? [], enabled, routeWhenDisabled: validateRouteWhenDisabledIsText(id, routeWhenDisabled) };
    }
    return { blocks, enterId: findEnterId(blocks) };
}
