// Finds the subagent and workflow files of a transcript.

import { readdir } from "node:fs/promises";

async function listDir(dir: string): Promise<string[]> {
    try {
        const names = await readdir(dir);
        const paths: string[] = [];
        for (let i = 0; i < names.length; i++)
            paths.push(`${dir}/${names[i]}`);
        return paths;
    }
    catch {
        return [];
    }
}

// Workflow agents write only under the scratchpad; the durable subagents/ folder misses them.
async function listClaudeScratchRoots(scratchRoot: string): Promise<string[]> {
    const scratchEntries = await listDir(scratchRoot);
    const scratchRoots: string[] = [];
    for (let i = 0; i < scratchEntries.length; i++) {
        const isClaudeRoot = scratchEntries[i].includes("/claude-");
        if (isClaudeRoot)
            scratchRoots.push(scratchEntries[i]);
    }
    return scratchRoots;
}

function buildSidechainDirs(transcriptPath: string, claudeScratchRoots: string[]): string[] {
    const sessionDir = transcriptPath.replace(/\.jsonl$/, "");
    const sessionId = sessionDir.slice(sessionDir.lastIndexOf("/") + 1);
    const projectDir = transcriptPath.slice(0, transcriptPath.lastIndexOf("/"));
    const projectName = projectDir.slice(projectDir.lastIndexOf("/") + 1);
    const dirs = [`${sessionDir}/subagents`];
    for (let i = 0; i < claudeScratchRoots.length; i++)
        dirs.push(`${claudeScratchRoots[i]}/${projectName}/${sessionId}/tasks`);
    return dirs;
}

function filterSidechainFiles(allPaths: string[]): string[] {
    const sidechainFiles: string[] = [];
    for (let i = 0; i < allPaths.length; i++) {
        const isJsonl = allPaths[i].endsWith(".jsonl");
        const isOutput = allPaths[i].endsWith(".output");
        const isSidechainFile = isJsonl || isOutput;
        if (isSidechainFile)
            sidechainFiles.push(allPaths[i]);
    }
    return sidechainFiles;
}

// Subagent and workflow tokens never reach the parent transcript, so gather their own files.
export async function findSidechainPaths(
    transcriptPath: string,
    scratchRoot: string,
): Promise<string[]> {
    const claudeScratchRoots = await listClaudeScratchRoots(scratchRoot);
    const dirs = buildSidechainDirs(transcriptPath, claudeScratchRoots);
    const listings: Promise<string[]>[] = [];
    for (let i = 0; i < dirs.length; i++)
        listings.push(listDir(dirs[i]));
    const listed = await Promise.all(listings);
    return filterSidechainFiles(listed.flat());
}
