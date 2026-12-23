from splitPythonFileTestHelpers import assertRefused, formatStayingClass, formatTwoFunctions, splitMod


def test_a_moved_function_takes_its_constant_with_it():
    source = f"LIMIT = 3\n\n\n{formatStayingClass()}\n\ndef last():\n    return LIMIT\n"
    _, newSources = splitMod({"mod.py": source}, 8, "import mod, modPart2; assert modPart2.last() == 3")
    assert "LIMIT = 3" in newSources["modPart2.py"]
    assert "LIMIT = 3" not in newSources["mod.py"]


def test_a_constant_that_staying_code_reads_is_imported_back():
    source = "LIMIT = 3\n\n\ndef stays():\n    return LIMIT\n\n\ndef last():\n    a = 1\n    return LIMIT + a\n"
    _, newSources = splitMod({"mod.py": source}, 8, "import mod; assert mod.stays() == 3")
    assert newSources["mod.py"].startswith("from modPart2 import LIMIT")


def test_a_function_that_is_not_at_the_end_is_moved():
    source = "def free():\n    return 1\n\n\nclass Thing:\n    pass\n\n\ndef user():\n    return Thing()\n"
    _, newSources = splitMod({"mod.py": source}, 9, "import mod, modPart2; assert modPart2.free() == 1")
    assert "def free" in newSources["modPart2.py"]


def test_a_mutable_value_stays_in_the_old_file():
    source = "STATE = []\n\n\ndef first():\n    return STATE\n\n\ndef last():\n    return STATE\n"
    assertRefused({"mod.py": source}, 6)


def test_a_global_statement_keeps_its_name_in_the_old_file():
    source = "COUNT = 0\n\n\ndef first():\n    global COUNT\n    COUNT += 1\n\n\ndef last():\n    return COUNT\n"
    assertRefused({"mod.py": source}, 6)


def test_a_constant_below_a_top_level_call_is_not_moved():
    source = "import os\n\nos.environ['A'] = '1'\nVALUE = os.environ['A']\n\n\ndef first():\n    return VALUE\n"
    assertRefused({"mod.py": source}, 6)


def test_a_decorated_function_is_not_moved():
    source = f"import functools\n\n\n{formatStayingClass()}\n\n@functools.cache\ndef last():\n    return 1\n"
    assertRefused({"mod.py": source}, 8)


def test_a_name_that_a_test_replaces_is_not_read_by_moved_code():
    mod = "def fetch():\n    return 1\n\n\ndef run():\n    return fetch()\n"
    use = "import mod\n\nmod.fetch = lambda: 2\nassert mod.run() == 2\n"
    _, newSources = splitMod({"mod.py": mod, "use.py": use}, 5, "import use")
    assert "def run" not in newSources.get("modPart2.py", "")


def test_a_name_that_a_test_replaces_by_setattr_is_not_read_by_moved_code():
    mod = "def fetch():\n    return 1\n\n\ndef run():\n    return fetch()\n"
    use = "import mod\n\nsetattr(mod, 'fetch', lambda: 2)\nassert mod.run() == 2\n"
    _, newSources = splitMod({"mod.py": mod, "use.py": use}, 5, "import use")
    assert "def run" not in newSources.get("modPart2.py", "")


def test_a_setattr_with_a_computed_name_refuses_the_file():
    use = "import mod\n\nfor name in ['last']:\n    setattr(mod, name, 1)\n"
    assertRefused({"mod.py": formatTwoFunctions(), "use.py": use}, 5)


def test_an_attribute_read_of_a_moved_name_still_works():
    use = "import mod\n\nassert mod.last() == 2\n"
    newPath, _ = splitMod({"mod.py": formatTwoFunctions(), "use.py": use}, 5, "import use")
    assert newPath is not None


def test_more_than_one_part_is_cut_when_one_is_not_enough():
    functions = []
    for number in range(4):
        functions.append(f"def f{number}():\n    a = {number}\n    b = a\n    return b\n")
    source = "\n\n".join(functions)
    _, newSources = splitMod({"mod.py": source}, 6, "import mod")
    assert sorted(newSources) == ["mod.py", "modPart2.py", "modPart3.py", "modPart4.py"]
    for text in newSources.values():
        assert len(text.splitlines()) <= 6


def test_a_file_that_cannot_reach_the_limit_has_no_half_cut():
    source = "def first():\n    return 1\n\n\nclass Big:\n    a = 1\n    b = 2\n    c = 3\n    d = 4\n    e = 5\n"
    assertRefused({"mod.py": source}, 4)


def test_a_parameter_named_like_a_staying_name_keeps_its_function():
    source = f"{formatStayingClass()}\n\ndef last(Stays):\n    return Stays\n"
    assertRefused({"mod.py": source}, 5)


def test_a_star_import_of_the_file_refuses_the_cut():
    assertRefused({"mod.py": formatTwoFunctions(), "use.py": "from mod import *\n"}, 5)


def test_a_second_cut_changes_nothing():
    _, newSources = splitMod({"mod.py": formatTwoFunctions()}, 5)
    newPath, secondSources = splitMod(newSources, 5)
    assert secondSources == newSources
    assert newPath is None
