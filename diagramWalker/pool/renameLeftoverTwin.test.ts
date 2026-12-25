// A line that waits for a person goes to the leftover queue when no function has the old name.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { addFreedLeftovers, addRenameLeftovers } from "./releaseWork.ts";
import { buildLeftoverLine, createEmptyPoolRepo, readAttention, readLeftoverQueue } from "./renameLeftoverTestHelpers.ts";
import { assertQueued, assertStillWaits, buildTwinLine, createTwinRepo, getUseLine } from "./renameLeftoverTwinTestHelpers.ts";

test("test_a_line_is_queued_when_no_function_has_the_old_name", { timeout: 120000 }, () => {
    assertQueued(createTwinRepo({}));
});

test("test_a_line_waits_while_a_function_has_the_old_name", { timeout: 120000 }, () => {
    assertStillWaits(createTwinRepo({ "a.py": "def get_x():\n    return 1\n" }));
});

test("test_a_line_waits_while_a_method_has_the_old_name", { timeout: 120000 }, () => {
    assertStillWaits(createTwinRepo({ "a.py": "class A:\n    def get_x(self):\n        return 1\n" }));
});

test("test_a_function_of_the_other_language_does_not_hold_the_line", { timeout: 120000 }, () => {
    assertQueued(createTwinRepo({ "a.ts": "export function get_x(): number {\n    return 1;\n}\n" }));
});

test("test_a_line_waits_while_an_excepted_function_has_the_old_name", { timeout: 120000 }, () => {
    const exceptions = [{ functionName: "get_x", locations: [{ file: "a.py", line: 1 }, { file: "b.py", line: 1 }], reason: "test" }];
    const definition = "def get_x():\n    return 1\n";
    assertStillWaits(createTwinRepo({ "a.py": definition, "b.py": definition, ".claude_hooks/debt-ratchet/twinExceptions.json": JSON.stringify(exceptions) }));
});

test("test_a_line_leaves_the_list_when_its_file_no_longer_has_the_old_name", { timeout: 120000 }, () => {
    const repo = createTwinRepo({ "a.py": "def get_x():\n    return 1\n" });
    writeFileSync(join(repo, "use.py"), "code = \"a.getX()\"\n");
    addFreedLeftovers(repo);
    assert.deepEqual(readAttention(repo), []);
    assert.deepEqual(readLeftoverQueue(repo), []);
});

test("test_a_gone_file_leaves_the_list_and_queues_nothing",{ timeout: 120000 }, () => {
    const repo = createEmptyPoolRepo();
    addRenameLeftovers(repo, [buildTwinLine(join(repo, "gone.py"))]);
    addFreedLeftovers(repo);
    assert.deepEqual(readAttention(repo), []);
    assert.deepEqual(readLeftoverQueue(repo), []);
});

// The entry says getX, the queued line says fetchX: the line can mean either function.
test("test_a_freed_line_keeps_its_new_name_when_another_rename_queued_the_same_old_name", { timeout: 120000 }, () => {
    const repo = createTwinRepo({});
    const usePath = join(repo, "use.py");
    addRenameLeftovers(repo, [`${usePath}: The old name \`get_x\` is now \`fetchX\`. Line 1: ${getUseLine()}`]);
    addFreedLeftovers(repo);
    assert.ok(readLeftoverQueue(repo).includes(buildLeftoverLine(usePath, 1, getUseLine())), readLeftoverQueue(repo).join("\n"));
});

test("test_a_line_that_a_later_rename_queued_is_not_queued_again",{ timeout: 120000 }, () => {
    const repo = createTwinRepo({});
    // Both lines have the new name getX, so the queued line says all that the entry says.
    // Two renames of one old name with different new names must both reach the queue: see the test above.
    // const queued = `${join(repo, "use.py")}: The old name \`get_x\` is now \`fetchX\`. Line 1: ${getUseLine()}`;
    const queued = `${join(repo, "use.py")}: The old name \`get_x\` is now \`getX\`. Line 1: ${getUseLine()}`;
    addRenameLeftovers(repo, [queued]);
    addFreedLeftovers(repo);
    assert.deepEqual(readAttention(repo), []);
    assert.deepEqual(readLeftoverQueue(repo), [queued]);
});
