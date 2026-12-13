from checkPythonDebtTestHelpers import executeCheckerOnBytes, getResult, listMessages
from pythonSource import DebtMessage


def test_places_a_message_after_a_byte_order_mark():
    # give a byte order mark before a bad name
    messages = listMessages("\N{BYTE ORDER MARK}def pieces():\n    return 1\n")
    # assert the column does not count the mark
    assert messages[0]["column"] == 5


def test_places_a_message_in_a_file_with_crlf_line_ends():
    # give CRLF line ends with a bad name on line 3
    result = getResult("\r\n\r\ndef pieces():\r\n    return 1\r\n")
    # assert the line and the column, and that the source has LF line ends
    assert [result["messages"][0]["line"], result["messages"][0]["column"]] == [3, 5]
    assert result["source"].count("\r") == 0


def test_returns_no_message_for_an_empty_file():
    # give an empty file
    result = getResult("")
    # assert no source text and no message
    assert result == {"source": "", "messages": []}


def test_returns_no_message_for_a_file_of_comments():
    # give two comment lines
    messages = listMessages("# one\n# two\n")
    # assert no message
    assert messages == []


def test_fails_on_a_file_with_a_syntax_error():
    # give a def with no colon
    completed = executeCheckerOnBytes(b"def getOne()\n    return 1\n")
    # assert a failed run that prints no result
    assert completed.returncode != 0
    assert completed.stdout == ""


def test_reads_a_file_with_its_encoding_line():
    # give a latin-1 file that names its encoding
    content = b"# -*- coding: latin-1 -*-\n# caf\xe9\ndef getOne():\n    return 1\n"
    completed = executeCheckerOnBytes(content)
    # assert the run passes, as Python accepts this file
    assert completed.returncode == 0, completed.stderr


def test_fails_on_bytes_that_python_refuses():
    # give a latin-1 byte with no encoding line
    completed = executeCheckerOnBytes(b"# caf\xe9\n")
    # assert a failed run that prints no result
    assert completed.returncode != 0
    assert completed.stdout == ""


def test_places_a_decorated_function_message_on_the_def_line():
    # give a decorator above a bad name
    messages = listMessages("@cache\ndef pieces():\n    return 1\n")
    # assert the message is on line 2
    assert messages[0]["line"] == 2


def test_places_an_async_function_message_on_the_name():
    # give an async def with a bad name
    messages = listMessages("async def pieces():\n    return 1\n")
    # assert the column of the name
    assert messages[0]["column"] == 11


def test_flags_a_nested_function_name():
    # give a bad name inside a function
    messages = listMessages("def getOne():\n    def pieces(): pass\n")
    # assert one name message
    assert str(messages).count(DebtMessage.FunctionName) == 1


def test_flags_a_method_name():
    # give a bad name inside a class
    messages = listMessages("class Box:\n    def pieces(self):\n        return 1\n")
    # assert one name message on the name
    assert [messages[0]["line"], messages[0]["column"]] == [2, 9]


def test_flags_a_lambda_default_argument():
    # give a lambda as a default value
    messages = listMessages("def getOne(key=lambda item: item):\n    return key\n")
    # assert one inline function message
    assert str(messages).count(DebtMessage.InlineFunction) == 1
