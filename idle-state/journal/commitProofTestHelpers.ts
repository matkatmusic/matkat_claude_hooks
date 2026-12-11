// test-helpers
import { createHash } from "node:crypto";
import { executeGit } from "./proofTestHelpers.ts";

function getCommitHashStart(body: string): string {
    const hasher = createHash("sha1");
    hasher.update(`commit ${Buffer.byteLength(body)}\0${body}`);
    const hash = hasher.digest("hex");
    return hash.slice(0, 7);
}

export function createTwoCommitsWithOneShortHash(repo: string): string {
    const tree = executeGit(repo, ["hash-object", "-t", "tree", "-w", "--stdin"], "");
    const bodiesByStart = new Map<string, string>();
    for (let number = 0; ; number++) {
        const body = `tree ${tree}\nauthor t <t@t> 0 +0000\ncommitter t <t@t> 0 +0000\n\n${number}\n`;
        const start = getCommitHashStart(body);
        const firstBody = bodiesByStart.get(start);
        if (firstBody !== undefined) {
            executeGit(repo, ["hash-object", "-t", "commit", "-w", "--stdin"], firstBody);
            executeGit(repo, ["hash-object", "-t", "commit", "-w", "--stdin"], body);
            return start;
        }
        bodiesByStart.set(start, body);
    }
}
