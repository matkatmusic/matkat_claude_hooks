// test-helpers Builds small diagram texts and temporary folders for the diagram walker tests.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createWalkState, writeRunFile } from "./walkState.ts";

export interface TestBlock {
    id: string;
    className: string;
    label: string;
    note?: string;
    enabled?: unknown;
    routeWhenDisabled?: unknown;
}

// The path is a full path, so the Command block works in any folder.
export function getNoopRunNote(): string {
    return `run: bun ${join(import.meta.dirname, "noopProgramTestHelpers.ts")}<br/>limit: 5`;
}

function formatBlockLines(block: TestBlock): string[] {
    const lines: string[] = [];
    const isEnabledSet = block.enabled !== undefined || block.routeWhenDisabled !== undefined;
    if (block.note !== undefined || isEnabledSet)
        lines.push(`  %% ==props==: ${JSON.stringify({ blockId: block.id, enabled: block.enabled, routeWhenDisabled: block.routeWhenDisabled, note: block.note })}`);
    const isDecision = block.className === "Decision";
    const shape = isDecision ? `{{"${block.label}"}}` : `["${block.label}"]`;
    lines.push(`  ${block.id}${shape}`);
    return lines;
}

// An edge is [from, to].
export function buildDiagramText(blocks: TestBlock[], edges: string[][]): string {
    const lines = ["flowchart TD"];
    for (const block of blocks)
        lines.push(...formatBlockLines(block));
    for (const [from, to] of edges)
        lines.push(`  ${from} --> ${to}`);
    for (const block of blocks)
        lines.push(`  class ${block.id} ${block.className}`);
    return `${lines.join("\n")}\n`;
}

export function formatDoProblem(blockId: string): string {
    return `${blockId}: the do: line is not allowed. Use a prompt: <file> line.`;
}

// Writes the text to its own prompt file. The note names the file with its full path.
export function buildPromptNote(text: string): string {
    const promptPath = join(mkdtempSync(join(tmpdir(), "walker-prompt-")), "work.md");
    writeFileSync(promptPath, `${text}\n`);
    return `prompt: ${promptPath}`;
}

// Enter, one Agent-task, the Command that follows it, and an exit: the shortest walk that stops for an agent.
export function buildAgentDiagramText(agentNote: string): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: agentNote },
        { id: "B_CHECK", className: "Command", label: "Check", note: getNoopRunNote() },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done in {repoFolder}" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_WORK"], ["B_WORK", "B_CHECK"], ["B_CHECK", "B_EXIT_COMPLETE"]]);
}

// Enter, a Command with the listNote, an Agent-task that prints items, the Command after it, and an exit.
export function buildListAndAgentDiagramText(startNote: string | undefined, listNote: string): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: startNote },
        { id: "B_LIST", className: "Command", label: "List", note: listNote },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Got {items}") },
        { id: "B_CHECK", className: "Command", label: "Check", note: getNoopRunNote() },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_LIST"], ["B_LIST", "B_WORK"], ["B_WORK", "B_CHECK"], ["B_CHECK", "B_EXIT_COMPLETE"]]);
}

// The Agent-task saves fixedList, and the Command after it uses fixedList.
export function buildAgentSavesDiagramText(): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_FIX", className: "Agent-task", label: "Fix", note: `${buildPromptNote("Fix {repoFolder}")}<br/>saves: fixedList` },
        { id: "B_CHECK", className: "Command", label: "Check", note: "run: bun lines.ts {fixedList}<br/>limit: 5" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done {fixedList}" },
    ];
    return buildDiagramText(blocks, [["B_START", "B_FIX"], ["B_FIX", "B_CHECK"], ["B_CHECK", "B_EXIT_COMPLETE"]]);
}

// An ask decision with Yes, No and None of these fit. The None of these fit exit shows noFitReason.
export function buildNoFitDiagramText(): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "Q_ASK", className: "Decision", label: "Fine?", note: "ask: Is {repoFolder} fine?" },
        { id: "Q_ASK_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_ASK_N", className: "No-path", label: "No" },
        { id: "Q_ASK_NONE", className: "None-fit-path", label: "None of these fit" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Fine", note: "result: Fine" },
        { id: "B_EXIT_NOT_FINE", className: "Exit-stopped", label: "Not fine", note: "result: Not fine" },
        { id: "B_EXIT_NO_FIT", className: "Exit-stopped", label: "No fit", note: "result: No choice fits: {noFitReason}" },
    ];
    const edges = [["B_START", "Q_ASK"], ["Q_ASK", "Q_ASK_Y"], ["Q_ASK", "Q_ASK_N"], ["Q_ASK", "Q_ASK_NONE"], ["Q_ASK_Y", "B_EXIT_COMPLETE"], ["Q_ASK_N", "B_EXIT_NOT_FINE"], ["Q_ASK_NONE", "B_EXIT_NO_FIT"]];
    return buildDiagramText(blocks, edges);
}

// Enter, a decision with the checkText, and two exits. Yes leads to B_EXIT_COMPLETE.
export function buildCheckDiagramText(commandNote: string, checkText: string): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_LIST", className: "Command", label: "List", note: commandNote },
        { id: "Q_CHECK", className: "Decision", label: "Check?", note: `check: ${checkText}` },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Yes end", note: "result: Yes" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "No end", note: "result: No" },
    ];
    const edges = [["B_START", "B_LIST"], ["B_LIST", "Q_CHECK"], ["Q_CHECK", "Q_Y"], ["Q_CHECK", "Q_N"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_EXIT_STOPPED"]];
    return buildDiagramText(blocks, edges);
}

// Enter, an agent block, and a "visits to Q_LIMIT reach 3" decision. No goes back to the agent block.
export function buildVisitLimitDiagramText(): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Work") },
        { id: "Q_LIMIT", className: "Decision", label: "Three?", note: "check: visits to Q_LIMIT reach 3" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "End", note: "result: Limit" },
    ];
    const edges = [["B_START", "B_WORK"], ["B_WORK", "Q_LIMIT"], ["Q_LIMIT", "Q_Y"], ["Q_LIMIT", "Q_N"], ["Q_Y", "B_EXIT_STOPPED"], ["Q_N", "B_WORK"]];
    return buildDiagramText(blocks, edges);
}

// Enter, a list command, a "was seen before" decision, and an agent block that loops back.
export function buildSeenListDiagramText(listPath: string): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start" },
        { id: "B_LIST", className: "Command", label: "List", note: `run: bun cat.ts ${listPath}<br/>limit: 5<br/>saves: items` },
        { id: "Q_SEEN", className: "Decision", label: "Seen?", note: "check: items was seen before" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Fix {items}") },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "Stuck", note: "result: Stuck {items}" },
    ];
    const edges = [["B_START", "B_LIST"], ["B_LIST", "Q_SEEN"], ["Q_SEEN", "Q_Y"], ["Q_SEEN", "Q_N"], ["Q_Y", "B_EXIT_STOPPED"], ["Q_N", "B_WORK"], ["B_WORK", "B_LIST"]];
    return buildDiagramText(blocks, edges);
}

// Enter, an ask decision with Yes and No, and two exits.
export function buildAskDiagramText(): string {
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "Q_ASK", className: "Decision", label: "Fault in code?", note: "ask: Read {repoFolder}. Is the fault in the code?" },
        { id: "Q_Y", className: "Yes-path", label: "Yes" },
        { id: "Q_N", className: "No-path", label: "No" },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Yes end", note: "result: Fixed" },
        { id: "B_EXIT_STOPPED", className: "Exit-stopped", label: "No end", note: "result: Look" },
    ];
    const edges = [["B_START", "Q_ASK"], ["Q_ASK", "Q_Y"], ["Q_ASK", "Q_N"], ["Q_Y", "B_EXIT_COMPLETE"], ["Q_N", "B_EXIT_STOPPED"]];
    return buildDiagramText(blocks, edges);
}

export function executeGit(folder: string, args: string[]): void {
    const run = spawnSync("git", ["-C", folder, ...args], { encoding: "utf8" });
    if (run.status !== 0)
        throw new Error(`git ${args.join(" ")} failed in ${folder}: ${run.stderr}`);
}

// A new empty git repository. The path is the real path, so it equals the path that git prints.
export function createGitFolder(): string {
    const folder = realpathSync(mkdtempSync(join(tmpdir(), "walker-test-")));
    executeGit(folder, ["init", "-q"]);
    return folder;
}

// A repository that holds a submodule folder named inner.
export function createSubmoduleFolders(): { superFolder: string; submoduleFolder: string } {
    const innerFolder = createGitFolder();
    executeGit(innerFolder, ["-c", "user.name=test", "-c", "user.email=test@test.test", "commit", "--allow-empty", "-q", "-m", "first"]);
    const superFolder = createGitFolder();
    executeGit(superFolder, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", innerFolder, "inner"]);
    return { superFolder, submoduleFolder: join(superFolder, "inner") };
}

export function writeTestRunFile(projectRoot: string, walkName: string, sessionId: string, isEnded: boolean): string {
    const walkFolder = join(projectRoot, ".claude_hooks", "diagramWalker");
    mkdirSync(walkFolder, { recursive: true });
    const state = { ...createWalkState(`/${walkName}.mmd`, "B_START"), sessionId, isEnded };
    const runFilePath = join(walkFolder, `${walkName}-run.json`);
    writeRunFile(runFilePath, [state]);
    return runFilePath;
}

// export function computeShowCommand(walkName: string): string {
//     return `bun ${join(import.meta.dirname, "walkDiagram.ts")} show ${walkName}`;
// }
export function computeShowCommand(projectRoot: string, walkName: string): string {
    return `bun --cwd=${projectRoot} ${join(import.meta.dirname, "walkDiagram.ts")} show ${walkName}`;
}

export function getTestRunPath(projectRoot: string, walkName: string): string {
    return join(projectRoot, ".claude_hooks", "diagramWalker", `${walkName}-run.json`);
}

export function listFileNames(folder: string, namePrefix: string): string[] {
    const fileNames: string[] = [];
    for (const fileName of readdirSync(folder).sort()) {
        if (fileName.startsWith(namePrefix))
            fileNames.push(fileName);
    }
    return fileNames;
}

// The folder is a git repository. It holds the diagram and three small programs that the diagram commands call.
export function createWalkFolder(diagramText: string): { folder: string; diagramPath: string; runPath: string; walkName: string } {
    const folder = createGitFolder();
    writeFileSync(join(folder, "lines.ts"), "for (const word of process.argv.slice(2)) console.log(word);\n");
    writeFileSync(join(folder, "cat.ts"), 'import { readFileSync } from "node:fs";\nconsole.log(readFileSync(process.argv[2], "utf8").trim());\n');
    writeFileSync(join(folder, "fails.ts"), 'console.log("out text");\nconsole.error("error text");\nprocess.exit(3);\n');
    writeFileSync(join(folder, "sleeps.ts"), "await Bun.sleep(10000);\n");
    const diagramPath = join(folder, "test.mmd");
    writeFileSync(diagramPath, diagramText);
    return { folder, diagramPath, runPath: join(folder, ".claude_hooks", "diagramWalker", "test-run.json"), walkName: "test" };
}

// The walker writes the list of run files of a session in this folder, so a test run never writes in the real session state folder.
const walkerStateDirectory = realpathSync(mkdtempSync(join(tmpdir(), "walker-state-")));

export function getWalkerStateDirectory(): string {
    return walkerStateDirectory;
}

// A null sessionId removes CLAUDE_CODE_SESSION_ID from the environment of the walker.
// The walker prints a short text and the path of the stop file: the stdout of this function is the full stop text of the file.
export function executeWalker(args: string[], startFolder: string, sessionId: string | null = "test-session"): { status: number | null; stdout: string; stderr: string } {
    const run = executeWalkerRaw(args, startFolder, sessionId);
    const stopFileMatch = run.stdout.match(/^file: (.+)$/m);
    if (stopFileMatch === null)
        return run;
    return { ...run, stdout: readFileSync(stopFileMatch[1], "utf8") };
}

// A null sessionId removes CLAUDE_CODE_SESSION_ID from the environment of the walker.
export function executeWalkerRaw(args: string[], startFolder: string, sessionId: string | null = "test-session"): { status: number | null; stdout: string; stderr: string } {
    const walkerPath = join(import.meta.dirname, "walkDiagram.ts");
    const environment: NodeJS.ProcessEnv = { ...process.env, CLAUDE_HOOKS_SESSION_STATE_DIR: walkerStateDirectory };
    delete environment.CLAUDE_CODE_SESSION_ID;
    if (sessionId !== null)
        environment.CLAUDE_CODE_SESSION_ID = sessionId;
    const run = spawnSync("bun", [walkerPath, ...args], { cwd: startFolder, encoding: "utf8", env: environment });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
