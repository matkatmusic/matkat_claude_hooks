import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { validateNewNames } from "./renameList.ts";

test("test_a_new_python_name_that_hides_a_library_module_is_rejected", () => {
    // a temp folder holds _logging.py
    const folder = mkdtempSync(`${tmpdir()}/renameList-`);
    writeFileSync(`${folder}/_logging.py`, "");
    // validateNewNames with _logging.py -> logging.py throws
    const renames = new Map([[`${folder}/_logging.py`, `${folder}/logging.py`]]);
    assert.throws(validateNewNames.bind(null, renames), /standard library name/);
    // _logging.py is still on disk
    assert.ok(existsSync(`${folder}/_logging.py`));
    rmSync(folder, { recursive: true });
});
