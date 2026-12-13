import ast
from pathlib import Path

from checkPythonDebtTestHelpers import listMessages
from pythonFunctionLength import countFunctionLines
from pythonFunctionRulesTestHelpers import buildFunctionSource
from pythonSource import DebtMessage, SourceFile


def test_counts_a_one_line_function_with_a_docstring():
    # give a docstring on the def line
    text = 'def getSample(): "doc"'
    tree = ast.parse(text)
    source = SourceFile(Path("sample.py"), text, [text], tree)
    # assert the def line counts
    assert countFunctionLines(source, tree.body[0]) == 1


def test_counts_a_line_with_code_after_a_docstring():
    # give a statement on the last docstring line
    text = 'def getSample():\n    "doc"; return 1'
    tree = ast.parse(text)
    source = SourceFile(Path("sample.py"), text, text.split("\n"), tree)
    # assert the def line and the statement line count
    assert countFunctionLines(source, tree.body[0]) == 2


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
