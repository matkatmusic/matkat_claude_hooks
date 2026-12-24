// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBashContentWrite } from "../shared/bashContentWrite.ts";

test("blocks a file descriptor redirect to a file", () => {
    assert.equal(isBashContentWrite("make 2> err.log"), true);
    assert.equal(isBashContentWrite("make 2>>err.log"), true);
});

test("blocks python inline code", () => {
    assert.equal(isBashContentWrite('python -c "open(1).write(2)"'), true);
    assert.equal(isBashContentWrite("python3 -c 'print(1)'"), true);
});

test("allows descriptor dups, dev null, and quoted text", () => {
    assert.equal(isBashContentWrite("ls 2>&1"), false);
    assert.equal(isBashContentWrite("make 2>/dev/null"), false);
    assert.equal(isBashContentWrite("make 2> /dev/null"), false);
    assert.equal(isBashContentWrite('git commit -m "run python -c and 2> x"'), false);
    assert.equal(isBashContentWrite("python script.py"), false);
});

test("blocks commands that write file content", () => {
    assert.equal(isBashContentWrite("cat > f.txt"), true);
    assert.equal(isBashContentWrite("cat <<EOF"), true);
    assert.equal(isBashContentWrite("sed -i s/a/b/ f"), true);
    assert.equal(isBashContentWrite("echo hi | tee f"), true);
});

test("blocks perl -pi -e", () => {
    assert.equal(isBashContentWrite("perl -pi -e 's/a/b/' f"), true);
});

test("blocks perl -i -pe", () => {
    assert.equal(isBashContentWrite("perl -i -pe 's/a/b/' f"), true);
});

test("blocks perl with a backup suffix after -i", () => {
    assert.equal(isBashContentWrite("perl -i.bak -pe 's/a/b/' f"), true);
});

test("blocks perl -0pi -e", () => {
    assert.equal(isBashContentWrite("perl -0pi -e 's/a/b/' f"), true);
});

test("blocks perl with -p and -i apart", () => {
    assert.equal(isBashContentWrite("perl -p -i -e 's/a/b/' f"), true);
});

test("blocks perl in place after &&", () => {
    assert.equal(isBashContentWrite("ls && perl -pi -e 's/a/b/' f"), true);
});

test("blocks perl in place after a semicolon", () => {
    assert.equal(isBashContentWrite("ls; perl -pi -e 's/a/b/' f"), true);
});

test("blocks perl in place after a pipe", () => {
    assert.equal(isBashContentWrite("ls | xargs perl -pi -e 's/a/b/'"), true);
});

test("allows perl -pe that only prints", () => {
    assert.equal(isBashContentWrite("perl -pe 's/a/b/' f"), false);
});

test("allows perl -ne that only prints", () => {
    assert.equal(isBashContentWrite("perl -ne 'print' f"), false);
});

test("allows a perl module flag that holds the letter i", () => {
    assert.equal(isBashContentWrite("perl -Mstrict -ne 'print' f"), false);
});

test("allows perl in place inside a quoted string", () => {
    assert.equal(isBashContentWrite('rg "perl -pi" f'), false);
});

test("blocks sed -E -i", () => {
    assert.equal(isBashContentWrite("sed -E -i 's/a/b/' f"), true);
});

test("blocks sed -n -i", () => {
    assert.equal(isBashContentWrite("sed -n -i '1p' f"), true);
});

test("blocks sed -Ei", () => {
    assert.equal(isBashContentWrite("sed -Ei 's/a/b/' f"), true);
});

test("blocks sed with a backup suffix after -i", () => {
    assert.equal(isBashContentWrite("sed -E -i.bak 's/a/b/' f"), true);
});

test("blocks sed --in-place", () => {
    assert.equal(isBashContentWrite("sed --in-place 's/a/b/' f"), true);
});

test("allows sed -n that only prints", () => {
    assert.equal(isBashContentWrite("sed -n '1,5p' f"), false);
});

test("allows sed -E that only prints", () => {
    assert.equal(isBashContentWrite("sed -E 's/a/b/' f"), false);
});

test("allows commands that do not write file content", () => {
    assert.equal(isBashContentWrite("rm f"), false);
    assert.equal(isBashContentWrite("mv a b"), false);
    assert.equal(isBashContentWrite("mkdir d"), false);
    assert.equal(isBashContentWrite("ls 2>&1"), false);
    assert.equal(isBashContentWrite("cmd > /dev/null"), false);
    assert.equal(isBashContentWrite('git commit -m "a > b"'), false);
});
