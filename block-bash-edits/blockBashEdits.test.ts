// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBashContentWrite } from "../shared/bashContentWrite.ts";

function assertBlocksFileDescriptorRedirectToFile(): void {
    assert.equal(isBashContentWrite("make 2> err.log"), true);
    assert.equal(isBashContentWrite("make 2>>err.log"), true);
}
test("blocks a file descriptor redirect to a file", assertBlocksFileDescriptorRedirectToFile);

function assertBlocksPythonInlineCode(): void {
    assert.equal(isBashContentWrite('python -c "open(1).write(2)"'), true);
    assert.equal(isBashContentWrite("python3 -c 'print(1)'"), true);
}
test("blocks python inline code", assertBlocksPythonInlineCode);

function assertAllowsDescriptorDupsDevNullAndQuotedText(): void {
    assert.equal(isBashContentWrite("ls 2>&1"), false);
    assert.equal(isBashContentWrite("make 2>/dev/null"), false);
    assert.equal(isBashContentWrite("make 2> /dev/null"), false);
    assert.equal(isBashContentWrite('git commit -m "run python -c and 2> x"'), false);
    assert.equal(isBashContentWrite("python script.py"), false);
}
test("allows descriptor dups, dev null, and quoted text", assertAllowsDescriptorDupsDevNullAndQuotedText);

function assertBlocksCommandsThatWriteFileContent(): void {
    assert.equal(isBashContentWrite("cat > f.txt"), true);
    assert.equal(isBashContentWrite("cat <<EOF"), true);
    assert.equal(isBashContentWrite("sed -i s/a/b/ f"), true);
    assert.equal(isBashContentWrite("echo hi | tee f"), true);
}
test("blocks commands that write file content", assertBlocksCommandsThatWriteFileContent);

function assertAllowsCommandsThatDoNotWriteFileContent(): void {
    assert.equal(isBashContentWrite("rm f"), false);
    assert.equal(isBashContentWrite("mv a b"), false);
    assert.equal(isBashContentWrite("mkdir d"), false);
    assert.equal(isBashContentWrite("ls 2>&1"), false);
    assert.equal(isBashContentWrite("cmd > /dev/null"), false);
    assert.equal(isBashContentWrite('git commit -m "a > b"'), false);
}
test("allows commands that do not write file content", assertAllowsCommandsThatDoNotWriteFileContent);
