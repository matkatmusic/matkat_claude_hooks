// test-helpers Walks a diagram whose needs: line has a default.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function getDefaultBlockLines(): string[] {
    return [
        "flowchart TD",
        "  %% ==props==: {\"blockId\":\"B_START\",\"note\":\"needs: word, order=first\"}",
        "  B_START[\"Start\"]",
        "  %% ==props==: {\"blockId\":\"B_DONE\",\"note\":\"run: bun done.ts<br/>limit: 30\"}",
        "  B_DONE[\"Print done\"]",
        "  %% ==props==: {\"blockId\":\"B_EXIT\",\"note\":\"result: done\"}",
        "  B_EXIT[\"Exit\"]",
        "  B_START --> B_DONE",
        "  B_DONE --> B_EXIT",
    ];
}

function getDefaultStyleLines(): string[] {
    return [
        "  classDef Enter fill:#79d4fb",
        "  classDef Command fill:#ffffff",
        "  classDef Exit-complete fill:#5df9b5",
        "  class B_START Enter",
        "  class B_DONE Command",
        "  class B_EXIT Exit-complete",
        "",
    ];
}

function writeDefaultDiagram(folder: string): string {
    const diagramPath = `${folder}/default.mmd`;
    writeFileSync(`${folder}/done.ts`, "console.log(\"done\");\n");
    writeFileSync(diagramPath, [...getDefaultBlockLines(), ...getDefaultStyleLines()].join("\n"));
    return diagramPath;
}

// Returns the saved values of the run file.
export function launchDefaultWalk(valueArguments: string[]): Record<string, string[]> {
    const folder = realpathSync(mkdtempSync(`${tmpdir()}/needs-default-`));
    spawnSync("git", ["init", "-q"], { cwd: folder });
    const env = { ...process.env, CLAUDE_CODE_SESSION_ID: "needs-default-test", CLAUDE_HOOKS_SESSION_STATE_DIR: folder };
    const walkerWords = [`${import.meta.dirname}/walkDiagram.ts`, "start", writeDefaultDiagram(folder), "walk1", ...valueArguments];
    const run = spawnSync("bun", walkerWords, { cwd: folder, encoding: "utf8", env });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    return JSON.parse(readFileSync(`${folder}/.claude_hooks/diagramWalker/walk1-run.json`, "utf8"))[0].savedValues;
}
