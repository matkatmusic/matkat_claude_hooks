// test-helpers Builds a git repo with one rename leftover job or queue.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { buildDiagramText, buildPromptNote, getNoopRunNote } from "../walkDiagramTestHelpers.ts";
import { createJob, createJobRepo, storeJobs } from "./checkJobTestHelpers.ts";
import { getPoolFolder, getQueuePath, readLines, writeLines } from "./workFiles.ts";

export function buildLeftoverLine(filePath: string, lineNumber: number, lineText: string): string {
    return `${filePath}: The old name \`get_x\` is now \`getX\`. Line ${lineNumber}: ${lineText}`;
}

export function getLeftoverText(): string {
    return "# code = f\"dropboxSync.get_x = {tmp!r} ${repoFolder} {workLines}\"";
}

export function createEmptyPoolRepo(files: Record<string, string> = { "a.py": "x = 1\n" }): string {
    const repo = createJobRepo(files);
    for (const workType of Object.values(WorkType))
        writeLines(getQueuePath(repo, workType), []);
    writeLines(join(getPoolFolder(repo), "needsAttention.txt"), []);
    storeJobs(repo);
    return repo;
}

export function createLeftoverJobRepo(fileName: string, fileText: string, lineText: string): string {
    const repo = createEmptyPoolRepo({ [fileName]: fileText });
    const job = createJob(repo, fileName, WorkType.RenameLeftover);
    storeJobs(repo, { ...job, lines: [buildLeftoverLine(job.filePath, 1, lineText)] });
    return repo;
}

// The walk prints the job text of walk1 to its agent, the way helperWorkLoop.mmd does.
export function executeJobTextWalk(repo: string): string {
    const walkerPath = join(import.meta.dirname, "..", "walkDiagram.ts");
    const run = spawnSync("bun", [walkerPath, "start", writeJobTextDiagram(repo), "walk1", `repoFolder=${repo}`], { cwd: repo, encoding: "utf8" });
    if (run.status !== 0)
        throw new Error(run.stderr);
    return readFileSync(join(repo, ".claude_hooks", "diagramWalker", "walk1-stop.md"), "utf8");
}

function writeJobTextDiagram(repo: string): string {
    const poolPath = import.meta.dirname;
    const blocks = [
        { id: "B_START", className: "Enter", label: "Start", note: "needs: repoFolder" },
        { id: "B_TEXT", className: "Command", label: "Text", note: `run: bun ${join(poolPath, "printWorkInstructions.ts")}<br/>arg: {repoFolder}<br/>arg: walk1<br/>saves: workInstructions<br/>limit: 60` },
        { id: "B_WORK", className: "Agent-task", label: "Work", note: buildPromptNote("Do these instructions:<br/>{workInstructions}") },
        { id: "B_CHECK", className: "Command", label: "Check", note: getNoopRunNote() },
        { id: "B_EXIT_COMPLETE", className: "Exit-complete", label: "Done", note: "result: Done" },
    ];
    const diagramPath = join(repo, "route.mmd");
    writeFileSync(diagramPath, buildDiagramText(blocks, [["B_START", "B_TEXT"], ["B_TEXT", "B_WORK"], ["B_WORK", "B_CHECK"], ["B_CHECK", "B_EXIT_COMPLETE"]]));
    return diagramPath;
}

export function readLeftoverQueue(repo: string): string[] {
    return readLines(getQueuePath(repo, WorkType.RenameLeftover));
}

export function readAttention(repo: string): string[] {
    return readLines(join(getPoolFolder(repo), "needsAttention.txt"));
}
