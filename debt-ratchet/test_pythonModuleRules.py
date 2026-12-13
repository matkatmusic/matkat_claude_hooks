from checkPythonDebtTestHelpers import listMessages
from pythonSource import DebtMessage


def test_flags_a_global_variable():
    # give MAXIMUM = 15 at the top level
    messages = listMessages("MAXIMUM = 15\n")
    # assert one GlobalVariable message
    assert str(messages).count(DebtMessage.GlobalVariable) == 1


def test_flags_a_top_level_call():
    # give print(1) at the top level
    messages = listMessages("print(1)\n")
    # assert one TopLevelCode message
    assert str(messages).count(DebtMessage.TopLevelCode) == 1


def test_allows_docstring_imports_definitions_and_all():
    # give a docstring, an import, a class, a function and __all__
    source = (
        '"""Sample."""\n'
        "import os\n"
        "from os import path\n"
        "class Box:\n"
        "    pass\n"
        "def getOne():\n"
        "    return 1\n"
        '__all__ = ["getOne"]\n'
    )
    messages = listMessages(source)
    # assert no message
    assert messages == []


def test_allows_a_main_guard_that_calls_main():
    # give def main and the guard with main()
    source = 'def main():\n    return 1\nif __name__ == "__main__":\n    main()\n'
    messages = listMessages(source)
    # assert no message
    assert messages == []


def test_flags_other_code_in_the_main_guard():
    # give the guard with sys.exit(main())
    source = 'if __name__ == "__main__":\n    sys.exit(main())\n'
    messages = listMessages(source)
    # assert one TopLevelCode message
    assert str(messages).count(DebtMessage.TopLevelCode) == 1


def test_flags_a_main_guard_with_an_else():
    # give the guard with main() and an else
    source = 'if __name__ == "__main__":\n    main()\nelse:\n    main()\n'
    messages = listMessages(source)
    # assert one TopLevelCode message for the whole if
    assert str(messages).count(DebtMessage.TopLevelCode) == 1


def test_allows_top_level_code_in_a_test_file():
    # give print(1) with isTestFile true
    # source = "MAXIMUM = 15\nprint(1)\n"
    source = "print(1)\n"
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert no GlobalVariable and no TopLevelCode message
    globalCount = str(messages).count(DebtMessage.GlobalVariable)
    topLevelCount = str(messages).count(DebtMessage.TopLevelCode)
    assert (globalCount, topLevelCount) == (0, 0)


def test_flags_a_file_name_with_underscores():
    # check a clean file named my_tool.py
    messages = listMessages("def getOne():\n    return 1\n", "my_tool.py")
    # assert one FileName message
    fileNameText = DebtMessage.FileName.format(name="my_tool.py")
    assert str(messages).count(fileNameText) == 1


def test_allows_camel_case_and_allowed_file_names():
    # check myTool.py, test_myTool.py and __init__.py
    source = "def getOne():\n    return 1\n"
    camelMessages = listMessages(source, "myTool.py")
    testMessages = listMessages(source, "test_myTool.py")
    packageMessages = listMessages(source, "__init__.py")
    # assert no message
    assert (camelMessages, testMessages, packageMessages) == ([], [], [])


def test_flags_a_test_file_with_underscores_in_its_name():
    # check test_my_tool.py
    messages = listMessages("def getOne():\n    return 1\n", "test_my_tool.py")
    # assert one FileName message
    fileNameText = DebtMessage.FileName.format(name="test_my_tool.py")
    assert str(messages).count(fileNameText) == 1


def test_flags_a_hyphen_file_name():
    # check my-tool.py
    messages = listMessages("def getOne():\n    return 1\n", "my-tool.py")
    # assert one FileName message
    fileNameText = DebtMessage.FileName.format(name="my-tool.py")
    assert str(messages).count(fileNameText) == 1


def test_flags_a_file_name_with_a_leading_underscore():
    # check _helpers.py
    messages = listMessages("def getOne():\n    return 1\n", "_helpers.py")
    # assert one FileName message
    fileNameText = DebtMessage.FileName.format(name="_helpers.py")
    assert str(messages).count(fileNameText) == 1


def test_does_not_silence_a_file_name_with_noqa():
    # check my_tool.py with # noqa on line 1
    source = "def getOne():  # noqa\n    return 1\n"
    messages = listMessages(source, "my_tool.py")
    # assert one FileName message
    fileNameText = DebtMessage.FileName.format(name="my_tool.py")
    assert str(messages).count(fileNameText) == 1


def test_flags_a_script_without_main():
    # give a #! line and def getOne
    source = "#!/usr/bin/env python3\ndef getOne():\n    return 1\n"
    messages = listMessages(source)
    # assert one ShebangMain message
    assert str(messages).count(DebtMessage.ShebangMain) == 1


def test_allows_a_script_with_main():
    # give a #! line and def main
    source = "#!/usr/bin/env python3\ndef main():\n    return 1\n"
    messages = listMessages(source)
    # assert no message
    assert messages == []


def test_allows_a_shebang_test_file_without_main():
    # give a #! line and a test function with isTestFile true
    source = "#!/usr/bin/env python3\ndef test_getsOne():\n    assert True\n"
    messages = listMessages(source, "test_sample.py", isTestFile=True)
    # assert no ShebangMain message
    assert str(messages).count(DebtMessage.ShebangMain) == 0
