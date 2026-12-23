// test-helpers Runs a walk whose command writes its own program, and reads the live log.
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { executeWalkerRaw } from "./walkDiagramTestHelpers.ts";
import { createLoggedWalk, listTextLines } from "./walkerLogTestHelpers.ts";

function executeWalkWithProgram(programText: string) {
    const walk = createLoggedWalk("bun program.ts");
    writeFileSync(join(walk.folder, "program.ts"), programText);
    const run = executeWalkerRaw(["start", walk.diagramPath, "test", "word=a"], walk.folder);
    return { ...walk, run };
}

function readLineSeconds(logPath: string, text: string): number {
    for (const line of listTextLines(readFileSync(logPath, "utf8"))) {
        if (line.endsWith(` test ${text}`))
            return Date.parse(line.split(" ")[0]) / 1000;
    }
    assert.fail(`missing log line: ${text}`);
}

export function assertLinesAreLive(): void {
    const walk = executeWalkWithProgram('console.log("one");\nawait Bun.sleep(2000);\nconsole.log("two");\n');
    assert.equal(walk.run.status, 0, walk.run.stderr);
    assert.ok(readLineSeconds(walk.logPath, "two") - readLineSeconds(walk.logPath, "one") > 1);
}

export function assertPartialLineIsLoggedBeforeTheEnd(): void {
    const walk = executeWalkWithProgram('process.stdout.write("part");\nawait Bun.sleep(2500);\nconsole.log("");\nconsole.log("end");\n');
    assert.equal(walk.run.status, 0, walk.run.stderr);
    assert.ok(readLineSeconds(walk.logPath, "end") - readLineSeconds(walk.logPath, "part") > 1);
}

export function assertKilledCommandKeepsItsPartialLine(): void {
    const walk = executeWalkWithProgram('process.stdout.write("half");\nawait Bun.sleep(20000);\n');
    assert.notEqual(walk.run.status, 0);
    assert.match(walk.run.stderr, /passed its limit of 5 seconds/);
    readLineSeconds(walk.logPath, "half");
    readLineSeconds(walk.logPath, "command exit: SIGKILL");
}

export function assertSplitCharacterStaysWhole(): void {
    const walk = executeWalkWithProgram("process.stdout.write(Buffer.from([0xc3]));\nawait Bun.sleep(200);\nprocess.stdout.write(Buffer.from([0xa9, 0x0a]));\n");
    assert.equal(walk.run.status, 0, walk.run.stderr);
    readLineSeconds(walk.logPath, "é");
}

export function assertFailedLogWriteStopsTheCommand(): void {
    const programText = "import { mkdirSync, rmSync, writeFileSync } from \"node:fs\";\nrmSync(\".claude_hooks/debtRatchet/walker.log\");\nmkdirSync(\".claude_hooks/debtRatchet/walker.log\");\nconsole.log(\"x\");\nawait Bun.sleep(2000);\nwriteFileSync(\"survived\", \"\");\n";
    const walk = executeWalkWithProgram(programText);
    assert.notEqual(walk.run.status, 0);
    assert.match(walk.run.stderr, /EISDIR/);
    Bun.sleepSync(2500);
    assert.ok(!existsSync(join(walk.folder, "survived")));
}
