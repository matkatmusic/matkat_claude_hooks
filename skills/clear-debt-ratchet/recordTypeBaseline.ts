#!/usr/bin/env bun
// Saves the type errors that exist before the run. checkLap.ts does not give them to a repair helper.
import { writeTypeBaseline } from "./lapState.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { executeTypeChecks, listTsconfigPaths } from "./typeChecks.ts";

async function main(): Promise<void> {
    const { repoRoot } = readDebtPaths(process.cwd());
    const typeErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
    writeTypeBaseline(repoRoot, typeErrors);
    console.log(JSON.stringify({ typeErrorsBeforeRunCount: typeErrors.length }));
}

if (import.meta.main) {
    main();
}
