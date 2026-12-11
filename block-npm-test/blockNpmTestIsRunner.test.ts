// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isRunner } from "./blockNpmTestIsRunner.ts";

test("isRunner: every suite form", () => {
    for (const command of [
        "npm test", "npm t", "npm run test", "npm run test:unit",
        "NODE_ENV=test npm test", "yarn test", "pnpm test", "bun test",
        "node --test", "npx jest", "jest --coverage", "npx vitest run",
        "vitest", "mocha", "tsx --test",
    ]) {
        assert.equal(isRunner(command.split(" ")), true, command);
    }
});

test("isRunner: not a runner", () => {
    // "make test" is now a test command.
    for (const command of ["", "npm run build", "npm tester", "node script.js", "ctest", "phpunit", "npx tsc"]) {
        const words: string[] = [];
        for (const word of command.split(" ")) {
            if (word)
                words.push(word);
        }
        assert.equal(isRunner(words), false, command);
    }
});

test("isRunner: npm run test:baseline is exempt, it applies the known-failures filter itself", () => {
    assert.equal(isRunner(["npm", "run", "test:baseline"]), false);
    assert.equal(isRunner(["npm", "run", "test:unit"]), true);
});
