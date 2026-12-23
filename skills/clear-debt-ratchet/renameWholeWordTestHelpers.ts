// test-helpers Builds small repos and renames their files for renameWholeWord.test.ts.
import { join } from "node:path";
import { applyRenames } from "./renameDebtFiles.ts";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";

export function createRenamedRepo(files: Record<string, string>, renames: Record<string, string>): string {
    const repo = createRepo(files);
    const paths = new Map<string, string>();
    for (const [oldName, newName] of Object.entries(renames))
        paths.set(join(repo, oldName), join(repo, newName));
    applyRenames(repo, paths);
    return repo;
}

// The module a_b.py, one holder file, and the rename a_b -> aB.
export function renamePythonModule(holderText: string): { repo: string; holder: string } {
    const repo = createRenamedRepo({ "a_b.py": "def main():\n    print(1)\n", "holder.py": holderText }, { "a_b.py": "aB.py" });
    return { repo, holder: readRepoFile(repo, "holder.py") };
}

export function renameUserCard(holderText: string): { repo: string; holder: string } {
    const repo = createRenamedRepo({ "UserCard.tsx": "export class UserCard {}\n", "holder.tsx": holderText }, { "UserCard.tsx": "userCard.tsx" });
    return { repo, holder: readRepoFile(repo, "holder.tsx") };
}
