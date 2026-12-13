from checkPythonDebtTestHelpers import listMessages


def test_flags_a_file_name_with_a_dot():
    # give a file with a dot inside its name
    messages = listMessages("", fileName="my.tool.py")
    # assert one file name message
    assert str(messages).count('The filename "my.tool.py"') == 1


def test_flags_a_test_file_name_with_a_dot():
    # give a test file with a dot inside its name
    messages = listMessages("", fileName="test_my.tool.py", isTestFile=True)
    # assert one file name message
    assert str(messages).count('The filename "test_my.tool.py"') == 1
