// test-helpers
import type { RenameUnit } from "./renameUnits.ts";

export function createUnit(listedPath: string, renames: [string, string][]): RenameUnit {
    return { listedPath, renames: new Map(renames) };
}
