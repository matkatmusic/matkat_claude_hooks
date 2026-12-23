// test-helpers Builds a walk that writes a walker log, and reads the log.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildDiagramText, buildPromptNote, createWalkFolder, getNoopRunNote } from "./walkDiagramTestHelpers.ts";

// Start, a Command, an Agent-task, the Command after it, and an exit.
function buildLoggedDiagramText(command: string): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: word" },
        { id: "B_SAY", className: "Command", label: "Say", note: `run: ${command}<br/>limit: 5` },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Say {word}") },
        { id: "B_CHECK", className: "Command", label: "Check", note: getNoopRunNote() },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_SAY"], ["B_SAY", "B_WORK"], ["B_WORK", "B_CHECK"], ["B_CHECK", "B_EXIT_COMPLETE"]]);
}

export function createLoggedWalk(command = "bun lines.ts hello") {
    const walk = createWalkFolder(buildLoggedDiagramText(command));
    const logPath = join(walk.folder, ".claude_hooks", "debtRatchet", "walker.log");
    const stopFilePath = join(walk.folder, ".claude_hooks", "diagramWalker", "test-stop.md");
    return { ...walk, logPath, stopFilePath };
}

export function listTextLines(text: string): string[] {
    const trimmedText = text.trimEnd();
    return trimmedText.split("\n");
}

// Each line starts with the time and the walk name. The result is the lines without that start.
export function readLogTexts(logPath: string): string[] {
    const texts: string[] = [];
    for (const line of listTextLines(readFileSync(logPath, "utf8"))) {
        const match = line.match(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z test (.*)$/);
        assert.ok(match, `no time and walk name: ${line}`);
        texts.push(match[1]);
    }
    return texts;
}

export function assertLinesInOrder(texts: string[], expected: string[]): void {
    let place = -1;
    for (const line of expected) {
        place = texts.indexOf(line, place + 1);
        assert.notEqual(place, -1, `missing or out of order: ${line}\n${texts.join("\n")}`);
    }
}
