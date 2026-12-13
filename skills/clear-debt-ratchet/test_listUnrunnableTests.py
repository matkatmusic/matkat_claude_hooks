from listUnrunnableTests import listFileFaults


def test_a_module_that_cannot_be_imported_is_a_fault():
    faults = listFileFaults("test_a.py", "import noSuchModule.sub\n", set(), False)
    assert faults == [{"line": 1, "kind": "import", "name": "noSuchModule"}]


def test_a_from_import_of_a_missing_module_is_a_fault():
    faults = listFileFaults(
        "test_a.py", "from noSuchModule import thing\n", set(), False
    )
    assert faults == [{"line": 1, "kind": "import", "name": "noSuchModule"}]


def test_an_import_inside_a_function_is_checked():
    source = "def test_a():\n    import noSuchModule\n"
    assert listFileFaults("test_a.py", source, set(), False)[0]["line"] == 2


def test_a_standard_library_import_is_no_fault():
    assert listFileFaults("test_a.py", "import os, unittest.mock\n", set(), False) == []


def test_an_import_for_type_checking_only_is_no_fault():
    source = "import typing\nif typing.TYPE_CHECKING:\n    import noSuchModule\n"
    assert listFileFaults("test_a.py", source, set(), False) == []


def test_an_import_under_except_import_error_is_no_fault():
    source = "try:\n    import noSuchModule\nexcept ImportError:\n    pass\n"
    assert listFileFaults("test_a.py", source, set(), False) == []


def test_a_relative_import_is_no_fault():
    assert (
        listFileFaults("test_a.py", "from .noSuchModule import a\n", set(), False) == []
    )


def test_a_module_of_the_project_is_no_fault():
    assert (
        listFileFaults("test_a.py", "import parseDebtLog\n", {"parseDebtLog"}, False)
        == []
    )


def test_a_test_function_with_a_parameter_is_a_fault():
    faults = listFileFaults(
        "test_a.py", "def test_a(tmp_path):\n    pass\n", set(), True
    )
    assert faults == [{"line": 1, "kind": "parameter", "name": "test_a"}]


def test_a_parameter_is_no_fault_when_parameters_are_not_checked():
    assert (
        listFileFaults("test_a.py", "def test_a(tmp_path):\n    pass\n", set(), False)
        == []
    )


def test_a_parameter_with_a_default_is_no_fault():
    assert (
        listFileFaults("test_a.py", "def test_a(size=1):\n    pass\n", set(), True)
        == []
    )


def test_a_decorated_test_function_with_a_parameter_is_no_fault():
    source = "from unittest import mock\n@mock.patch('os.sep')\ndef test_a(fakeSep):\n    pass\n"
    assert listFileFaults("test_a.py", source, set(), True) == []


def test_a_file_that_does_not_parse_has_no_fault():
    assert listFileFaults("test_a.py", "def (:\n", set(), True) == []
