// The text of the skill body that the main chat reads.
import type { UnsupportedTest } from "./listTests.ts";

export interface RunSummary {
    repoRoot: string;
    outputFolder: string;
    // Empty when no test needs an agent.
    scriptPath: string;
    counts: { tests: number; unchecked: number; copies: number; chunks: number };
    unsupported: UnsupportedTest[];
}

export function formatLongFilesBody(longFiles: string[], maxFileLines: number): string {
    return `# prune-tests\n\nThese test files have more than ${maxFileLines} lines:\n\n- ${longFiles.join("\n- ")}\n\nRun /clear-debt-ratchet first. Then run /prune-tests again. Do nothing else.\n`;
}

function formatProgramCommand(repoRoot: string, program: string, programArguments: string[]): string {
    // The command starts with bun, which the skill allows. --cwd sets the repo the program works on.
    return `\`bun --cwd="${repoRoot}" "${import.meta.dirname}/${program}" "${programArguments.join('" "')}"\``;
}

function listWorkflowSteps(scriptPath: string): string[] {
    const hasScript = scriptPath !== "";
    if (!hasScript)
        return [];
    return [`Call the Workflow tool with exactly this input. This skill is the opt-in of the user: \`${JSON.stringify({ scriptPath })}\`. The workflow runs at most 8 agents at one time: a number above 8 runs as 8. When the workflow stops early, still do the next steps. They read the verdict files on disk.`];
}

function listProgramSteps(run: RunSummary): string[] {
    const verdictsFolder = `${run.outputFolder}/verdicts`;
    const pruneListPath = `${run.outputFolder}/prune-list.json`;
    return [
        `Run ${formatProgramCommand(run.repoRoot, "writePruneList.ts", [verdictsFolder, pruneListPath])}.`,
        `Run ${formatProgramCommand(run.repoRoot, "recordKeptTests.ts", [verdictsFolder])}.`,
        `Run ${formatProgramCommand(run.repoRoot, "applyPruneList.ts", [pruneListPath])}.`,
        "Run the test command of each project that holds a changed file: the nearest package.json above the file.",
        "Show the user the list that the apply program prints, what the first program prints (the counts, the bad records and the path of the full lists), the counts of the tests that are not read (below) with the path of the full list, and each chunk number in failedChunks. Tell the user that this skill does not run `bunx eslint --fix` on the changed test files.",
    ];
}

function formatSteps(run: RunSummary): string {
    const hasWork = run.counts.chunks + run.counts.copies > 0;
    if (!hasWork)
        return "No test needs a check. Show the user the counts of the tests that are not read (below) with the path of the full list.\n";
    const lines: string[] = [];
    for (const step of [...listWorkflowSteps(run.scriptPath), ...listProgramSteps(run)])
        lines.push(`${lines.length + 1}. ${step}`);
    return `## Steps\nWhen a program step fails, do not run the next step. Show the user the message.\n${lines.join("\n")}\n`;
}

export function formatNotReadList(unsupported: UnsupportedTest[]): string {
    const lines: string[] = [];
    for (const { file, line, why } of unsupported)
        lines.push(`- ${file}:${line} | ${why}`);
    return `${lines.join("\n")}\n`;
}

function formatUnsupported(unsupported: UnsupportedTest[], outputFolder: string): string {
    const counts = new Map<string, number>();
    for (const { why } of unsupported)
        counts.set(why, (counts.get(why) ?? 0) + 1);
    const lines: string[] = [];
    for (const [why, count] of counts)
        lines.push(`- ${why}: ${count}`);
    return `## Tests that are not read (${unsupported.length})\n${lines.join("\n")}\nFull list: ${outputFolder}/not-read.txt\n`;
}

export function formatRunBody(run: RunSummary): string {
    const { tests, unchecked, copies, chunks } = run.counts;
    const summary = `Tests: ${tests}. To check: ${unchecked}. Exact copies: ${copies}. Chunks: ${chunks}.`;
    return `# prune-tests\n\n${summary}\n\n${formatSteps(run)}\n${formatUnsupported(run.unsupported, run.outputFolder)}`;
}
