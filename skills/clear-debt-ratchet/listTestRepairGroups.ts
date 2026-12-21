// Test files that share an import form one group, cut into chunks of 4 files.
import { listTestRepairJobs, type FailingTest, type TestRepairJob } from "./listTestRepairBatches.ts";
import type { BatchableJob } from "./exportedValueJobs.ts";

export interface TestRepairChunk {
    jobs: TestRepairJob[];
    fileSet: string[];
}

function getMaxFilesPerChunk(): number {
    return 4;
}

// Number of agents = ceil(N / 4). The files are divided as equally as possible, the larger chunks first.
export function listChunkSizes(fileCount: number): number[] {
    const chunkCount = Math.ceil(fileCount / getMaxFilesPerChunk());
    const smallSize = Math.floor(fileCount / chunkCount);
    const largeChunkCount = fileCount % chunkCount;
    const sizes: number[] = [];
    for (let index = 0; index < chunkCount; index++) {
        const isLarge = index < largeChunkCount;
        sizes.push(isLarge ? smallSize + 1 : smallSize);
    }
    return sizes;
}

function findRoot(parents: number[], index: number): number {
    let root = index;
    while (parents[root] !== root)
        root = parents[root];
    return root;
}

// Two jobs that list the same file are linked. The link is transitive.
// function listJobLinkParents(jobs: TestRepairJob[]): number[] {
function listJobLinkParents<Job extends BatchableJob>(jobs: Job[]): number[] {
    const parents: number[] = [];
    const firstIndexByFile = new Map<string, number>();
    for (const [index, job] of jobs.entries()) {
        parents.push(index);
        for (const file of job.fileSet) {
            const firstIndex = firstIndexByFile.get(file) ?? index;
            firstIndexByFile.set(file, firstIndex);
            parents[findRoot(parents, index)] = findRoot(parents, firstIndex);
        }
    }
    return parents;
}

// function listJobGroups(jobs: TestRepairJob[]): TestRepairJob[][] {
export function listJobGroups<Job extends BatchableJob>(jobs: Job[]): Job[][] {
    const parents = listJobLinkParents(jobs);
    const groupsByRoot = new Map<number, Job[]>();
    for (const [index, job] of jobs.entries()) {
        const root = findRoot(parents, index);
        const group = groupsByRoot.get(root) ?? [];
        group.push(job);
        groupsByRoot.set(root, group);
    }
    return [...groupsByRoot.values()];
}

function buildChunk(jobs: TestRepairJob[]): TestRepairChunk {
    const fileSet = new Set<string>();
    for (const job of jobs) {
        for (const file of job.fileSet)
            fileSet.add(file);
    }
    return { jobs, fileSet: [...fileSet] };
}

function splitGroupIntoChunks(group: TestRepairJob[]): TestRepairChunk[] {
    const chunks: TestRepairChunk[] = [];
    let start = 0;
    for (const size of listChunkSizes(group.length)) {
        chunks.push(buildChunk(group.slice(start, start + size)));
        start = start + size;
    }
    return chunks;
}

// The chunks of a group run one after the other. The groups run at the same time.
export function listTestRepairGroups(failingTests: FailingTest[]): TestRepairChunk[][] {
    const groups: TestRepairChunk[][] = [];
    for (const group of listJobGroups(listTestRepairJobs(failingTests)))
        groups.push(splitGroupIntoChunks(group));
    return groups;
}
