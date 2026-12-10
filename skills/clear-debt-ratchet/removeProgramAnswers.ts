#!/usr/bin/env bun
// The first step of the loop: a new launch must not read the answers of an old launch. A resume takes this call from the cache.
import { removeProgramAnswers } from "./fixWorkflowFolder.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";

function main(): void {
    removeProgramAnswers(readDebtPaths(process.cwd()).repoRoot);
}

// The load check of the loop imports each source file: an import removes nothing.
if (import.meta.main)
    main();
