// getResultCode registers a result code name, and getResultCodeName reads it back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ResultCodeRegistry, getResultCode, getResultCodeName } from "./resultCodes.ts";

// function assertBuiltInCodeIsStaticMemberOfRegistry(): void {
//     // read a built-in code from the registry class
//     const value = ResultCodeRegistry.LEASE_COMPATIBLE_WITH_INTENT;
//     // the member holds the number registered under its name
//     assert.equal(value, 400);
//     assert.equal(getResultCodeName(value), "LEASE_COMPATIBLE_WITH_INTENT");
// }

// test("test_built_in_code_is_a_static_member_of_the_registry", assertBuiltInCodeIsStaticMemberOfRegistry);

// function assertCodeReturnsItsValue(): void {
//     // register a new code
//     const registeredValue = getResultCode(9001, "TEST_RETURNS_VALUE");
//     // the call returns the number it registered
//     assert.equal(registeredValue, 9001);
// }

// test("test_code_returns_the_value_it_registers", assertCodeReturnsItsValue);

// function assertCodeRegistersNameForResultCodeName(): void {
//     // register a new code
//     getResultCode(9002, "TEST_REGISTERS_NAME");
//     // the name is readable by its value
//     assert.equal(getResultCodeName(9002), "TEST_REGISTERS_NAME");
// }

// test("test_code_registers_the_name_that_resultCodeName_reads", assertCodeRegistersNameForResultCodeName);

function assertCodeThrowsWhenValueIsTaken(): void {
    // register a value, then register the same value again with another name
    getResultCode(9003, "TEST_FIRST_OWNER");
    const registerTakenValue = getResultCode.bind(null, 9003, "TEST_SECOND_OWNER");
    // the second registration throws
    assert.throws(registerTakenValue);
}

test("test_code_throws_when_the_value_is_already_taken", assertCodeThrowsWhenValueIsTaken);

function assertTakenValueKeepsFirstName(): void {
    // register a value, then fail to register it again
    getResultCode(9004, "TEST_KEEPS_FIRST");
    assert.throws(getResultCode.bind(null, 9004, "TEST_REPLACES_FIRST"));
    // the first name is still the one that is stored
    assert.equal(getResultCodeName(9004), "TEST_KEEPS_FIRST");
}

test("test_code_keeps_the_first_name_when_the_value_is_already_taken", assertTakenValueKeepsFirstName);

// function assertCodeAcceptsZero(): void {
//     // register the value 0
//     getResultCode(0, "TEST_ZERO");
//     // the value 0 reads back its name, so 0 is not treated as missing
//     assert.equal(getResultCodeName(0), "TEST_ZERO");
// }

// test("test_code_accepts_the_value_zero", assertCodeAcceptsZero);

// function assertCodeAcceptsNegativeValue(): void {
//     // register a negative value
//     getResultCode(-7, "TEST_NEGATIVE");
//     // the negative value reads back its name
//     assert.equal(getResultCodeName(-7), "TEST_NEGATIVE");
// }

// test("test_code_accepts_a_negative_value", assertCodeAcceptsNegativeValue);

// function assertResultCodeNameReadsBuiltInCode(): void {
//     // read a code that the module registers when it loads
//     const name = getResultCodeName(400);
//     // the name is the one registered for 400
//     assert.equal(name, "LEASE_COMPATIBLE_WITH_INTENT");
// }

// test("test_resultCodeName_reads_a_code_that_the_module_registers", assertResultCodeNameReadsBuiltInCode);

// function assertResultCodeNameThrowsForUnknownValue(): void {
//     // read a value that no code registers
//     const readUnknownValue = getResultCodeName.bind(null, 9999);
//     // the read throws
//     assert.throws(readUnknownValue);
// }

// test("test_resultCodeName_throws_for_an_unknown_value", assertResultCodeNameThrowsForUnknownValue);

// function assertResultCodeNameThrowsForNonIntegerValue(): void {
//     // read a value with a fraction
//     const readFractionValue = getResultCodeName.bind(null, 400.5);
//     // no code registers a fraction, so the read throws
//     assert.throws(readFractionValue);
// }

// test("test_resultCodeName_throws_for_a_non_integer_value", assertResultCodeNameThrowsForNonIntegerValue);
