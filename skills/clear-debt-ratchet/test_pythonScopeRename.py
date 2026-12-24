from renamePythonFunctionTestHelpers import (
    getBox,
    getTwoOwners,
    renameShortName,
    renameUserCheck,
)


def test_a_nested_function_and_its_uses_get_the_new_name():
    source = "def outer():\n    def userCheck():\n        return 1\n    return userCheck\n"
    run, sources = renameUserCheck({"mod.py": source})
    assert sources["mod.py"] == source.replace("userCheck", "validateUser"), run.stderr


def test_the_line_picks_one_of_two_nested_functions_with_the_same_name():
    run, sources = renameUserCheck({"mod.py": getTwoOwners()}, 6)
    expected = getTwoOwners().replace("def userCheck():\n        return 2", "def validateUser():\n        return 2")
    expected = expected.replace("return userCheck\n", "return validateUser\n")
    assert sources["mod.py"] == expected, run.stderr


def test_two_nested_functions_with_the_same_name_need_a_line():
    run, sources = renameUserCheck({"mod.py": getTwoOwners()})
    assert run.returncode == 3, run.stderr
    assert "give the line" in run.stderr
    assert sources["mod.py"] == getTwoOwners()


def test_a_top_level_function_that_no_file_imports_gets_the_new_name():
    source = "def userCheck():\n    return 1\n\n\ntotal = userCheck()\n"
    run, sources = renameUserCheck({"mod.py": source}, 1)
    assert sources["mod.py"] == source.replace("userCheck", "validateUser"), run.stderr


def test_an_importer_of_the_same_name_keeps_its_name():
    source = "def outer():\n    def userCheck():\n        return 1\n    return userCheck()\n"
    other = "from mod import userCheck\nuserCheck()\n"
    run, sources = renameUserCheck({"mod.py": source, "use.py": other})
    assert sources["use.py"] == other, run.stderr
    assert "validateUser" in sources["mod.py"], run.stderr


def test_a_function_nested_in_a_method_gets_the_new_name():
    source = "class Box:\n    def openBox(self):\n        def userCheck():\n            return 1\n        return userCheck()\n"
    run, sources = renameUserCheck({"mod.py": source})
    assert sources["mod.py"] == source.replace("userCheck", "validateUser"), run.stderr


def test_an_inner_binding_of_the_same_name_keeps_its_name():
    inner = "    def other(userCheck):\n        return userCheck\n"
    source = "def outer():\n    def userCheck():\n        return 1\n" + inner + "    return userCheck()\n"
    run, sources = renameUserCheck({"mod.py": source})
    expected = source.replace("def userCheck", "def validateUser").replace("return userCheck()", "return validateUser()")
    assert sources["mod.py"] == expected, run.stderr


def test_a_new_name_that_the_owner_function_uses_is_refused():
    source = "def outer():\n    def userCheck():\n        return 1\n    return validateUser(userCheck)\n"
    run, sources = renameUserCheck({"mod.py": source})
    assert run.returncode == 3, run.stderr
    assert sources["mod.py"] == source


def test_a_short_name_inside_the_word_def_renames_only_the_name():
    source = "def outer():\n    async def a():\n        return 1\n    return a\n"
    run, sources = renameShortName({"mod.py": source})
    assert sources["mod.py"] == source.replace("def a()", "def validateUser()").replace("return a\n", "return validateUser\n"), run.stderr


def test_a_fixture_method_is_refused():
    source = "class Box:\n    @pytest.fixture\n    def userCheck(self):\n        return 1\n"
    run, sources = renameUserCheck({"mod.py": source})
    assert run.returncode == 3, run.stderr
    assert "pytest fixture" in run.stderr
    assert sources["mod.py"] == source


def test_a_method_named_in_a_string_stays_in_the_string():
    source = getBox() + "getattr(Box, 'userCheck')\n"
    run, sources = renameUserCheck({"mod.py": source})
    assert sources["mod.py"].endswith("getattr(Box, 'userCheck')\n"), run.stderr
    assert "def validateUser(self)" in sources["mod.py"]


def test_a_top_level_lambda_and_its_importer_get_the_new_name():
    source = "userCheck = lambda: 1\nuserCheck()\n"
    other = "from mod import userCheck\nuserCheck()\n"
    run, sources = renameUserCheck({"mod.py": source, "use.py": other})
    assert sources["mod.py"] == source.replace("userCheck", "validateUser"), run.stderr
    assert sources["use.py"] == other.replace("userCheck", "validateUser"), run.stderr


def test_a_method_and_its_self_and_class_uses_get_the_new_name():
    run, sources = renameUserCheck({"mod.py": getBox()})
    assert sources["mod.py"] == getBox().replace("userCheck", "validateUser"), run.stderr


def test_a_method_that_another_object_calls_is_refused():
    other = "from mod import Box\nbox = Box()\nbox.userCheck()\n"
    run, sources = renameUserCheck({"mod.py": getBox(), "use.py": other})
    assert run.returncode == 3, run.stderr
    assert sources["mod.py"] == getBox()


def test_a_method_of_a_class_with_a_base_class_is_refused():
    source = getBox().replace("class Box:", "class Box(Base):")
    run, sources = renameUserCheck({"mod.py": source})
    assert run.returncode == 3, run.stderr
    assert sources["mod.py"] == source
