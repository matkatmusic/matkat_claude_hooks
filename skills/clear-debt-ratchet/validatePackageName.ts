// A new Python module name must not be the name of a package beside it.
import { existsSync, readdirSync } from "node:fs";
import { basename, dirname } from "node:path";
import { RefusedRenameError } from "./refusedRenameError.ts";

export function validateNameIsNotPackage(newPath: string): void {
    const moduleName = basename(newPath, ".py").toLowerCase();
    for (const entry of readdirSync(dirname(newPath))) {
        const isSameName = entry.toLowerCase() === moduleName;
        if (isSameName) {
            const isPackage = existsSync(`${dirname(newPath)}/${entry}/__init__.py`);
            if (isPackage)
                // throw new Error(`A package holds the new name: ${newPath}. Nothing is changed.`);
                throw new RefusedRenameError(`A package holds the new name: ${newPath}. Nothing is changed.`);
        }
    }
}
