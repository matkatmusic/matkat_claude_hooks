from splitPythonFileTestHelpers import formatCaller, formatCallTest, formatTwoFunctions, splitForCaller, splitThenFix


def test_a_module_attribute_caller_reads_the_part_file():
    newText = splitForCaller(formatCaller("import mod", "mod"))
    assert "modPart2.last()" in newText


def test_an_alias_caller_reads_the_part_file():
    newText = splitForCaller(formatCaller("import mod as other", "other"))
    assert "modPart2.last()" in newText


def test_an_import_inside_a_function_gets_the_part_import_there():
    splitForCaller("def run():\n    import mod\n\n    return mod.last()\n")


def test_a_from_module_import_name_caller_still_works():
    splitForCaller("from mod import last\n\n\ndef run():\n    return last()\n")


def test_a_patch_of_a_moved_name_still_reaches_its_caller():
    source = "def first():\n    return 1\n\n\ndef middle():\n    return 3\n\n\ndef last():\n    return 2\n"
    code = 'from unittest.mock import patch\n\nimport mod\n\n\ndef run():\n    with patch("mod.last", return_value=9):\n        return mod.last()\n'
    splitThenFix({"mod.py": source, "use.py": code}, 9, "import use\nassert use.run() == 9\n")


def test_two_cuts_in_one_run_send_each_caller_to_its_part_file():
    functions = []
    for number in range(1, 5):
        functions.append(f"def get{number}():\n    return {number}\n")
    caller = "import mod\n\n\ndef test_all():\n    assert (mod.get1(), mod.get2(), mod.get3(), mod.get4()) == (1, 2, 3, 4)\n"
    newSources = splitThenFix({"mod.py": "\n\n".join(functions), "test_mod.py": caller}, 5, "import test_mod\ntest_mod.test_all()\n")
    assert "modPart3" in newSources["test_mod.py"]


def test_a_dotted_package_caller_reads_the_part_file():
    sources = {"pkg/__init__.py": "", "pkg/mod.py": formatTwoFunctions()}
    sources["use.py"] = formatCaller("import pkg.mod", "pkg.mod")
    splitThenFix(sources, 5, formatCallTest(), "pkg/mod.py")


def test_a_from_package_import_module_caller_reads_the_part_file():
    sources = {"pkg/__init__.py": "", "pkg/mod.py": formatTwoFunctions()}
    sources["use.py"] = formatCaller("from pkg import mod", "mod")
    splitThenFix(sources, 5, formatCallTest(), "pkg/mod.py")


def test_a_name_used_only_in_a_string_stays_importable_from_the_cut_file():
    code = 'CODE = "import mod; mod.last()"\n'
    checkedCode = "import use\nexec(use.CODE)\nimport mod\nassert mod.last() == 2\n"
    newSources = splitThenFix({"mod.py": formatTwoFunctions(), "use.py": code}, 5, checkedCode)
    assert "# noqa: F401" in newSources["mod.py"]


def test_a_staying_function_that_reads_a_moved_name_still_works():
    source = "def run():\n    return last()\n\n\ndef last():\n    return 2\n"
    splitThenFix({"mod.py": source, "use.py": "import mod\n\nRESULT = mod.run\n"}, 5, "import use\nassert use.RESULT() == 2\n")


def test_an_import_of_the_cut_file_read_through_the_module_still_works():
    source = "import os\n\n\ndef first():\n    return 1\n\n\ndef last():\n    return os.sep\n"
    caller = formatCaller("import mod", "mod").replace("mod.last()", "mod.os.sep")
    splitThenFix({"mod.py": source, "use.py": caller}, 8, "import use\nimport os\nassert use.run() == os.sep\n")


def test_an_import_of_the_cut_file_patched_only_through_a_string_still_works():
    source = "import os\n\n\ndef first():\n    return 1\n\n\ndef last():\n    return os.getcwd()\n"
    code = 'from unittest.mock import patch\n\nimport mod\n\n\ndef run():\n    with patch("mod.os.getcwd", return_value=2):\n        return mod.last()\n'
    splitThenFix({"mod.py": source, "use.py": code}, 8, formatCallTest())
