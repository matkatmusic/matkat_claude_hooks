// test-helpers
import { createFixture, getSpawnImport, type Fixture } from "./callTracerTestHelper.ts";

export function createRunWithProgramFixture(): Fixture {
    const run = "function run(program: string) { spawnSync(program); }\n";
    return createFixture(`${getSpawnImport()}${run}const first = run("echo");\nconst second = run("tmux");\n`);
}
