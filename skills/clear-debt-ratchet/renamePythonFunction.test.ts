// renameExportedFunction.ts sends a .py path to the Python rename tool.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listLeftForYouLines, readRepoFile } from "./renameDebtTestHelper.ts";
import { executePythonRename, getPythonDefinition } from "./renamePythonFunctionTestHelpers.ts";

test("test_a_python_function_is_renamed_through_the_same_command", () => {
    const { repo, run } = executePythonRename({ "mod.py": getPythonDefinition(), "use.py": "from mod import userCheck\nuserCheck()\n" }, "validateUser");
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.py"), "def validateUser():\n    return 1\n");
    assert.equal(readRepoFile(repo, "use.py"), "from mod import validateUser\nvalidateUser()\n");
});

test("test_the_old_name_in_a_python_string_is_left_over", () => {
    const { run } = executePythonRename({ "mod.py": getPythonDefinition(), "use.py": "import mod\ngetattr(mod, 'userCheck')\n" }, "validateUser");
    const leftLines = listLeftForYouLines(run);
    assert.ok(leftLines.includes("leftover: use.py:2: getattr(mod, 'userCheck')"), run.stdout);
});

test("test_an_argparse_attribute_with_the_old_name_is_not_left_over", () => {
    // const useLines = ["import mod", "parser.add_argument('--userCheck')", "print(args.userCheck)", "options = Namespace(userCheck=False)", "patch('mod.userCheck')"];
    // the rename now changes "mod.userCheck" in a string, so the use that stays has no prefix
    const useLines = ["import mod", "parser.add_argument('--userCheck')", "print(args.userCheck)", "options = Namespace(userCheck=False)", "getattr(mod, 'userCheck')"];
    const { run } = executePythonRename({ "mod.py": getPythonDefinition(), "use.py": `${useLines.join("\n")}\n` }, "validateUser");
    const leftLines = listLeftForYouLines(run);
    assert.ok(!leftLines.includes("leftover: use.py:3: print(args.userCheck)"), run.stdout);
    assert.ok(!leftLines.includes("leftover: use.py:4: options = Namespace(userCheck=False)"), run.stdout);
    // assert.ok(leftLines.includes("leftover: use.py:5: patch('mod.userCheck')"), run.stdout);
    assert.ok(leftLines.includes("leftover: use.py:5: getattr(mod, 'userCheck')"), run.stdout);
});

test("test_a_python_name_without_an_allowed_verb_throws", () => {
    const { repo, run } = executePythonRename({ "mod.py": getPythonDefinition() }, "checkUser");
    assert.notEqual(run.status, 0);
    assert.equal(readRepoFile(repo, "mod.py"), getPythonDefinition());
});

test("test_a_python_name_may_start_with_an_underscore", () => {
    const { repo, run } = executePythonRename({ "mod.py": getPythonDefinition() }, "_validateUser");
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.py"), "def _validateUser():\n    return 1\n");
});

test("test_a_python_rename_skips_and_names_a_file_that_does_not_parse", () => {
    const { repo, run } = executePythonRename({ "mod.py": getPythonDefinition(), "broken.py": "def userCheck(:\n" }, "validateUser");
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.py"), "def validateUser():\n    return 1\n");
    const leftLines = listLeftForYouLines(run);
    assert.ok(leftLines.includes("leftover: broken.py does not parse. The rename did not read it."), run.stdout);
});
