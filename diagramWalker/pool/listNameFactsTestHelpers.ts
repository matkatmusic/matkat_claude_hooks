// test-helpers Builds a repo and lists the name facts of one of its files.
import { join } from "node:path";
import { createRepoWithFiles } from "../debtCommandsTestHelpers.ts";
import { listNameFacts } from "./listNameFacts.ts";

export function listFactsOfRepo(fileTexts: Record<string, string>, fileName: string): { facts: string; filePath: string } {
    const repo = createRepoWithFiles(fileTexts);
    const filePath = join(repo, fileName);
    return { facts: listNameFacts(repo, filePath).join("\n"), filePath };
}
