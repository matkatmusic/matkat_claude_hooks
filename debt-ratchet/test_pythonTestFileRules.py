from checkPythonDebtTestHelpers import listMessages
from pythonSource import DebtMessage


def test_allows_imports_a_docstring_and_test_functions():
    # a test file with a docstring, an import and two test_ functions with a local variable
    source = (
        '"""Sample."""\n'
        "import os\n"
        "from os import path\n"
        "def test_getsOne():\n    total = 1\n    assert total\n"
        "async def test_getsTwo():\n    total = 2\n    assert total\n"
    )
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert no message
    assert messages == []


def test_flags_a_helper_function_in_a_test_file():
    # def getRepo beside a test_ function
    source = (
        "def getRepo():\n    return 1\ndef test_getsRepo():\n    assert getRepo()\n"
    )
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert one TestFileContent message
    assert str(messages).count(DebtMessage.TestFileContent) == 1


def test_flags_a_class_in_a_test_file():
    # a TestCase class with two test_ methods
    source = (
        "class RepoTest(unittest.TestCase):\n"
        "    def test_getsOne(self):\n        assert True\n"
        "    def test_getsTwo(self):\n        assert True\n"
    )
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert one TestFileContent message
    assert str(messages).count(DebtMessage.TestFileContent) == 1


def test_flags_a_variable_in_a_test_file():
    # MAXIMUM = 15 at the top level
    messages = listMessages("MAXIMUM = 15\n", "test_sample.py", isTestFile=True)
    # assert one TestFileContent message and one GlobalVariable message
    contentCount = str(messages).count(DebtMessage.TestFileContent)
    globalCount = str(messages).count(DebtMessage.GlobalVariable)
    assert (contentCount, globalCount) == (1, 1)


def test_flags_an_annotated_variable_in_a_test_file():
    # maximum: int = 15 at the top level
    messages = listMessages("maximum: int = 15\n", "test_sample.py", isTestFile=True)
    # assert one TestFileContent message and one GlobalVariable message
    contentCount = str(messages).count(DebtMessage.TestFileContent)
    globalCount = str(messages).count(DebtMessage.GlobalVariable)
    assert (contentCount, globalCount) == (1, 1)


def test_flags_an_export_list_in_a_test_file_once():
    # __all__ at the top level
    messages = listMessages("__all__ = []\n", "test_sample.py", isTestFile=True)
    # assert one TestFileContent message and no GlobalVariable message
    contentCount = str(messages).count(DebtMessage.TestFileContent)
    globalCount = str(messages).count(DebtMessage.GlobalVariable)
    assert (contentCount, globalCount) == (1, 0)


def test_flags_a_string_that_is_not_the_docstring():
    # a string after an import
    source = 'import os\n"""Sample."""\n'
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert one TestFileContent message
    assert str(messages).count(DebtMessage.TestFileContent) == 1


def test_flags_a_main_block_in_a_test_file():
    # an if __name__ block that calls unittest.main()
    source = 'import unittest\nif __name__ == "__main__":\n    unittest.main()\n'
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert one TestFileContent message
    assert str(messages).count(DebtMessage.TestFileContent) == 1


def test_allows_a_function_inside_a_test_function():
    # def getOne inside a test_ function
    source = "def test_getsOne():\n    def getOne():\n        return 1\n    getOne()\n"
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert no message
    assert messages == []


def test_allows_a_class_inside_a_test_function():
    # class Box inside a test_ function
    source = "def test_buildsBox():\n    class Box:\n        pass\n    Box()\n"
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert no message
    assert messages == []


def test_allows_the_same_code_in_a_source_file():
    # def getRepo with isTestFile false
    messages = listMessages("def getRepo():\n    return 1\n")
    # assert no TestFileContent message
    assert str(messages).count(DebtMessage.TestFileContent) == 0
