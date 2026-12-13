import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readTestFacts } from "./testFacts.ts";

test("test_readTestFacts_reads_a_python_test_file", () => {
    const text = "class TestX:\n    def test_a(self):\n        pass\n\n\n@pytest.mark.skip\ndef test_b():\n    pass\n\n\n# def test_c():\n";
    assert.deepEqual(readTestFacts({ "/repo/test_a.py": text })["/repo/test_a.py"], { liveTests: [{ name: "TestX.test_a", title: "test_a" }], offTitles: ["test_b"], commentedTitles: ["test_c"] });
});

test("test_readTestFacts_reads_a_typescript_file_with_the_present_readers", () => {
    const facts = readTestFacts({ "/repo/a.test.ts": `test("a", run);\n` });
    assert.deepEqual(facts["/repo/a.test.ts"], { liveTests: [{ name: "a", title: "a" }], offTitles: [], commentedTitles: [] });
});
