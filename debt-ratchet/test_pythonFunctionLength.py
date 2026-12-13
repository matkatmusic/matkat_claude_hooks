from checkPythonDebtTestHelpers import listMessages
from pythonFunctionRulesTestHelpers import buildFunctionSource
from pythonSource import DebtMessage


def test_allows_a_function_of_the_maximum_length():
    # give a function of exactly 15 counted lines
    messages = listMessages(buildFunctionSource(14))
    # assert no message
    assert str(messages).count("has too many lines") == 0


def test_flags_a_function_one_line_too_long():
    # give a function of 16 counted lines
    messages = listMessages(buildFunctionSource(15))
    # assert one message on the def line
    assert str(messages).count("has too many lines") == 1
    for message in messages:
        if "has too many lines" in message["message"]:
            assert message["line"] == 1
            text = DebtMessage.TooLong.format(
                name="getSample", lineCount=16, maxLines=15
            )
            assert message["message"] == text


def test_skips_blank_comment_and_docstring_lines():
    # give 15 code lines plus a blank line, a # line and a 3-line docstring
    skippedLines = '\n    """\n    Get a total.\n    """\n\n    # a comment\n'
    source = buildFunctionSource(14).replace("\n", skippedLines, 1)
    messages = listMessages(source)
    # assert no message
    assert str(messages).count("has too many lines") == 0
