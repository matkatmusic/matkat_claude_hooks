// The project root of a folder: the superproject folder when the folder is inside a submodule.
import { readGitOutput } from "../idle-state/journal/mainProjectFolder.ts";

export function findProjectRoot(folder: string): string {
    const superproject = readGitOutput(folder, ["rev-parse", "--show-superproject-working-tree"]).trim();
    if (superproject !== "")
        return superproject;
    return readGitOutput(folder, ["rev-parse", "--show-toplevel"]).trim();
}
