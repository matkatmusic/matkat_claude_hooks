from checkPythonDebtTestHelpers import listMessages
from pythonSource import DebtMessage


# Old rule is off: and/or in an if or while is no longer flagged by NamedBoolean.
# def test_flags_and_inside_an_if():
#     # give if a and b
#     messages = listMessages("def getSample():\n    if a and b:\n        pass\n")
#     # assert one NamedBoolean message
#     assert str(messages).count(DebtMessage.NamedBoolean) == 1
#
#
# def test_flags_or_inside_a_while():
#     # give while a or b
#     messages = listMessages("def getSample():\n    while a or b:\n        pass\n")
#     # assert one NamedBoolean message
#     assert str(messages).count(DebtMessage.NamedBoolean) == 1


def test_allows_a_45_character_condition_with_one_and():
    # give an if whose condition is 45 characters and holds one and
    condition = "a" * 20 + " and " + "b" * 20
    messages = listMessages(f"def getSample():\n    if {condition}:\n        pass\n")
    # assert no NameCondition message
    assert str(messages).count(DebtMessage.NameCondition) == 0


def test_flags_a_51_character_condition_with_no_operator():
    # give an if whose condition is one 51 character name
    messages = listMessages(f"def getSample():\n    if {'a' * 51}:\n        pass\n")
    # assert one NameCondition message
    assert str(messages).count(DebtMessage.NameCondition) == 1


def test_flags_a_short_condition_with_two_ands():
    # give if a and b and c
    messages = listMessages("def getSample():\n    if a and b and c:\n        pass\n")
    # assert one NameCondition message
    assert str(messages).count(DebtMessage.NameCondition) == 1


def test_flags_a_short_condition_with_nested_or_and_and():
    # give if (a or b) and c
    messages = listMessages("def getSample():\n    if (a or b) and c:\n        pass\n")
    # assert one NameCondition message
    assert str(messages).count(DebtMessage.NameCondition) == 1


def test_allows_a_method_call_in_an_if():
    # give if block.is_enabled()
    messages = listMessages("def getSample():\n    if block.is_enabled():\n        pass\n")
    # assert no NameCondition message
    assert str(messages).count(DebtMessage.NameCondition) == 0


def test_allows_two_calls_joined_by_one_and():
    # give if func_a(x) == 1 and func_b(y) == 2
    messages = listMessages("def getSample():\n    if func_a(x) == 1 and func_b(y) == 2:\n        pass\n")
    # assert no NameCondition message and no OneCallInIf message
    assert str(messages).count(DebtMessage.NameCondition) == 0
    assert str(messages).count(DebtMessage.OneCallInIf) == 0


def test_flags_a_condition_with_two_operators_in_an_elif():
    # give an elif a and b and c
    messages = listMessages("def getSample():\n    if a:\n        pass\n    elif a and b and c:\n        pass\n")
    # assert one NameCondition message
    assert str(messages).count(DebtMessage.NameCondition) == 1


def test_flags_a_long_condition_in_a_while():
    # give a while whose condition is one 51 character name
    messages = listMessages(f"def getSample():\n    while {'a' * 51}:\n        pass\n")
    # assert one NameCondition message
    assert str(messages).count(DebtMessage.NameCondition) == 1


def test_allows_a_short_condition_with_one_or_in_a_while():
    # give while a or b
    messages = listMessages("def getSample():\n    while a or b:\n        pass\n")
    # assert no NameCondition message and no NamedBoolean message
    assert str(messages).count(DebtMessage.NameCondition) == 0
    assert str(messages).count(DebtMessage.NamedBoolean) == 0


def test_allows_and_in_an_assignment():
    # give isReady = a and b inside a function
    messages = listMessages("def getSample():\n    isReady = a and b\n")
    # assert no message
    assert str(messages).count(DebtMessage.NamedBoolean) == 0


def test_allows_one_call_in_an_if():
    # give if isinstance(data, dict) and if data.get("reason") == "x"
    source = 'def getSample():\n    if isinstance(data, dict):\n        pass\n    if data.get("reason") == "x":\n        pass\n'
    messages = listMessages(source)
    # assert no message
    assert str(messages).count(DebtMessage.OneCallInIf) == 0


# Old rule is off: two calls in an if are no longer flagged.
# def test_flags_two_calls_in_one_if_once():
#     # give if len(a) > len(b)
#     source = "def getSample():\n    if len(a) > len(b):\n        pass\n"
#     messages = listMessages(source)
#     # assert one OneCallInIf message
#     assert str(messages).count(DebtMessage.OneCallInIf) == 1
#
#
# def test_counts_two_for_a_compound_call_condition():
#     # give if isinstance(data, dict) and data.get("reason") == "x"
#     source = 'def getSample():\n    if isinstance(data, dict) and data.get("reason") == "x":\n        pass\n'
#     messages = listMessages(source)
#     # assert one NamedBoolean and one OneCallInIf message
#     booleanCount = str(messages).count(DebtMessage.NamedBoolean)
#     callCount = str(messages).count(DebtMessage.OneCallInIf)
#     assert (booleanCount, callCount) == (1, 1)


def test_flags_a_regex_call_in_an_if():
    # give if pattern.search(text)
    source = "def getSample():\n    if pattern.search(text):\n        pass\n"
    messages = listMessages(source)
    # assert one NameRegex message
    assert str(messages).count(DebtMessage.NameRegex) == 1


def test_allows_a_regex_result_stored_first():
    # give hasDigit = pattern.search(text), then if hasDigit
    source = "def getSample():\n    hasDigit = pattern.search(text)\n    if hasDigit:\n        pass\n"
    messages = listMessages(source)
    # assert no message
    assert str(messages).count(DebtMessage.NameRegex) == 0


def test_counts_one_boolean_in_a_lambda_inside_an_if():
    # give a lambda with a and b inside an if test
    source = "def getSample():\n    if sorted(c, key=lambda d: a and b):\n        pass\n"
    messages = listMessages(source)
    # assert one NamedBoolean message
    assert str(messages).count(DebtMessage.NamedBoolean) == 1


def test_counts_one_regex_call_in_a_boolean_inside_an_if():
    # give if a and pattern.search(text)
    source = "def getSample():\n    if a and pattern.search(text):\n        pass\n"
    messages = listMessages(source)
    # assert one NameRegex message
    assert str(messages).count(DebtMessage.NameRegex) == 1


def test_flags_and_inside_a_lambda_outside_a_condition():
    # give a lambda with a and b in an assignment
    source = "def getSample():\n    value = sorted(c, key=lambda d: a and b)\n"
    messages = listMessages(source)
    # assert one NamedBoolean message
    assert str(messages).count(DebtMessage.NamedBoolean) == 1


def test_flags_a_regex_call_in_a_boolean_outside_a_condition():
    # give isOk = a and pattern.search(text)
    source = "def getSample():\n    isOk = a and pattern.search(text)\n"
    messages = listMessages(source)
    # assert one NameRegex message
    assert str(messages).count(DebtMessage.NameRegex) == 1
