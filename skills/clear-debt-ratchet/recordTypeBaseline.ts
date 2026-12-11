#!/usr/bin/env bun
// Saves the type errors and the file texts from before the run. checkLap.ts compares with them.
import { writeTypeBaseline } from "./lapState.ts";
import { writeModLoadBaseline } from "./listModLoadFailures.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { writeTestSnapshot } from "./testGuardPart4.ts";
import { executeTypeChecks, listTsconfigPaths } from "./typeChecks.ts";

async function main(): Promise<void> {
    const { repoRoot } = readDebtPaths(process.cwd());
    const typeErrors = await executeTypeChecks(listTsconfigPaths(repoRoot));
    writeTypeBaseline(repoRoot, typeErrors);
    writeTestSnapshot(repoRoot);
    await writeModLoadBaseline(repoRoot);
    console.log(JSON.stringify({ typeErrorsBeforeRunCount: typeErrors.length }));
}

if (import.meta.main) {
    main();
}
