// The path rules of a note line that names a file: call: and prompt:.
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// The first line of a note line that names a file.
export function getNoteFileText(note: string | undefined): string {
    return (note ?? "").split("\n")[0].trim();
}

export function getNotePath(diagramFolder: string, fileText: string): string {
    return resolve(diagramFolder, fileText.startsWith("~/") ? join(homedir(), fileText.slice(2)) : fileText);
}
