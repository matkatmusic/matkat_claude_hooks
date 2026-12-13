from checkPythonDebt import filterSilencedMessages
from checkPythonDebtTestHelpers import getResult, listMessages
from pythonSource import DebtMessage


def test_returns_the_file_text_as_source():
    # give a file with one clean function
    text = "def getOne():\n    return 1\n"
    result = getResult(text)
    # assert the result source equals the file text
    assert result["source"] == text


def test_returns_no_message_for_a_clean_file():
    # give def getOne(): return 1
    messages = listMessages("def getOne():\n    return 1\n")
    # assert messages is an empty list
    assert messages == []


def test_drops_the_byte_order_mark_from_the_source():
    # give a file that starts with a byte order mark
    result = getResult("\N{BYTE ORDER MARK}def getOne():\n    return 1\n")
    # assert the source starts with the code
    assert result["source"].startswith("def getOne")


def test_replaces_unicode_line_separators_in_the_source():
    # give a comment that holds a line separator and a paragraph separator
    comment = "# a\N{LINE SEPARATOR}b\N{PARAGRAPH SEPARATOR}c"
    result = getResult(f"def getOne():\n    return 1  {comment}\n")
    # assert each separator is a space
    assert result["source"] == "def getOne():\n    return 1  # a b c\n"


def test_drops_a_message_on_a_noqa_line():
    # give one message on line 1 and one message on line 2
    messages = [{"line": 1, "message": "a"}, {"line": 2, "message": "b"}]
    # silence line 2
    keptMessages = filterSilencedMessages(messages, {2})
    # assert only the message on line 1 stays
    assert keptMessages == [{"line": 1, "message": "a"}]


def test_keeps_a_file_name_message_on_a_noqa_line():
    # give a file name message on line 1
    messages = [{"line": 1, "message": 'The filename "a_b" does not match'}]
    # silence line 1
    keptMessages = filterSilencedMessages(messages, {1})
    # assert the message stays
    assert keptMessages == messages


def test_drops_the_message_of_a_noqa_line():
    # give a name fault on a line with # noqa
    messages = listMessages("def getSample():\n    def pieces(): pass  # noqa\n")
    # assert no name message
    assert str(messages).count(DebtMessage.FunctionName) == 0
