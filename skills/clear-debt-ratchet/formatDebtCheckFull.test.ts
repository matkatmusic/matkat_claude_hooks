// A prompt of one debt kind also has the check with no kind, for the messages that an edit adds.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { DebtKind } from "./debtKinds.ts";
import { getDebtCheckCommand } from "./formatDebtCheck.ts";
import { collectFactsOfA, createFolder, executeCommand, listCommandLines } from "./formatDebtCheckTestHelpers.ts";
import { formatExportedValuePrompt } from "./formatExportedValuePrompt.ts";
import { formatFixPrompt } from "./formatFixPromptPart2.ts";

test("test_a_fix_prompt_of_one_kind_holds_the_check_with_and_without_the_kind", () => {
    const folder = createFolder({ "a.ts": "x\n" });
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const facts = collectFixFacts(`${folder}/a.ts`, folder, detail, undefined, [], DebtKind.LongFunction);
    const lines = formatFixPrompt(facts).split("\n");
    assert.ok(lines.includes(`    ${facts.checkCommand}`));
    assert.ok(lines.includes(`    ${getDebtCheckCommand([`${folder}/a.ts`])} --all`));
});

test("test_a_python_fix_prompt_of_one_kind_holds_the_check_without_the_kind", () => {
    const folder = createFolder({ "a.py": "x = 1\n" });
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const facts = collectFixFacts(`${folder}/a.py`, folder, detail, undefined, [], DebtKind.LongFunction);
    const lines = listCommandLines(formatFixPrompt(facts));
    assert.ok(lines.includes(`    ${getDebtCheckCommand([`${folder}/a.py`])} --all`));
});

test("test_a_fix_prompt_with_no_kind_holds_no_second_command", () => {
    const facts = collectFactsOfA(createFolder({ "a.ts": "x\n" }));
    const commandLines = listCommandLines(formatFixPrompt(facts));
    assert.deepEqual(commandLines, [`    ${facts.checkCommand}`, `    ${facts.checkCommand} --all`]);
});

test("test_only_the_second_check_of_a_long_function_prompt_shows_a_global_variable", { timeout: 20000 }, () => {
    const source = `export function getItems(): number[] {\n    return [\n${"        1,\n".repeat(16)}    ];\n}\nconst ITEM = 1;\n`;
    const folder = createFolder({ "a.ts": source });
    const detail = { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 1, missingTest: false };
    const facts = collectFixFacts(`${folder}/a.ts`, folder, detail, undefined, [], DebtKind.LongFunction);
    const [fullCommand, kindCommand] = listCommandLines(formatFixPrompt(facts));
    assert.doesNotMatch(executeCommand(kindCommand).stdout, /const ITEM/);
    assert.match(executeCommand(fullCommand).stdout, /const ITEM/);
});

test("test_the_value_prompt_holds_the_check_with_and_without_the_kind", () => {
    const job = { sourcePath: "/p/a.ts", valueNames: ["VALUE"], messages: [], fileSet: ["/p/a.ts", "/p/b.ts"] };
    const lines = formatExportedValuePrompt(job, []).split("\n");
    assert.ok(lines.includes(`    ${getDebtCheckCommand(job.fileSet, DebtKind.GlobalVariable)}`));
    assert.ok(lines.includes(`    ${getDebtCheckCommand(job.fileSet)} --all`));
});
