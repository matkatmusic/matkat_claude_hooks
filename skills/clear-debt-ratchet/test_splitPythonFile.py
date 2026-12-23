from splitPythonFileTestHelpers import formatMainBlockTests, formatTwoFunctions, splitMainBlock, splitMod


def test_a_long_python_file_is_cut_and_each_importer_resolves():
    # cut a long file and import each importer
    sources = {
        "mod.py": "def first():\n    return 1\n\n\ndef last():\n    return 2\n",
        "use.py": "from mod import first, last\n\nassert first() + last() == 3\n",
        "again.py": "if True:\n    from mod import last\nassert last() == 2\n",
    }
    newPath, newSources = splitMod(sources, 5, "import use, again, mod")
    assert newPath.endswith("modPart2.py")
    assert newSources["mod.py"] == "def first():\n    return 1\n"
    assert newSources["modPart2.py"] == "def last():\n    return 2\n"
    assert newSources["use.py"].startswith(
        "from mod import first\nfrom modPart2 import last\n"
    )


def test_the_old_file_imports_the_moved_name_it_still_uses():
    mainBlock = 'if __name__ == "__main__":\n    last()\n'
    source = (
        "def first():\n    return 1\n\n\ndef last():\n    print(2)\n\n\n" + mainBlock
    )
    # _, newSources = splitMod({"mod.py": source}, 8, "import mod")
    # the old file is 9 lines after this cut, so the limit is 9
    _, newSources = splitMod({"mod.py": source}, 9, "import mod")
    keptText = "from modPart2 import last\n\n\ndef first():\n    return 1\n\n\n"
    # the blank lines are as ruff format leaves them
    assert newSources["mod.py"] == keptText + mainBlock


def test_a_main_block_with_no_test_call_left_prints_no_success_text():
    _, newSources = splitMod({"mod.py": formatMainBlockTests("")}, 7)
    assert '# if __name__ == "__main__":\n' in newSources["mod.py"]
    assert '#     print("all tests passed")\n' in newSources["mod.py"]


def test_a_main_block_with_other_code_left_keeps_its_print():
    _, newSources = splitMod({"mod.py": formatMainBlockTests("    len('x')\n")}, 7)
    assert '\n    print("all tests passed")\n' in newSources["mod.py"]


# splitMainBlock moved to splitPythonFileTestHelpers.py: a test file holds only tests.


def test_a_main_block_with_an_else_and_only_moved_calls_is_refused():
    assert splitMainBlock("    test_first()\n    test_last()\nelse:\n    pass\n") is None


def test_a_main_block_with_an_elif_and_only_moved_calls_is_refused():
    assert splitMainBlock("    test_first()\n    test_last()\nelif 1:\n    pass\n") is None


def test_a_main_block_with_an_else_whose_print_would_stay_alone_is_refused():
    block = "    test_first()\n    test_last()\n    print(1)\nelse:\n    pass\n"
    assert splitMainBlock(block, 9) is None


def test_a_main_block_with_an_else_and_other_code_left_is_cut():
    block = "    len('x')\n    test_first()\n    test_last()\nelse:\n    pass\n"
    assert splitMainBlock(block) is not None


def test_a_main_block_with_calls_only_in_its_else_is_cut():
    block = "    pass\nelse:\n    test_first()\n    test_last()\n"
    # the old file keeps the whole block and an import, so the limit is 9
    assert splitMainBlock(block, 9) is not None


def test_a_main_block_with_a_nested_if_is_cut():
    block = "    if 1:\n        test_first()\n        test_last()\n"
    assert splitMainBlock(block) is not None


def test_a_main_block_with_only_prints_stays():
    _, newSources = splitMod({"mod.py": formatTwoFunctions() + '\n\nif __name__ == "__main__":\n    print(1)\n'}, 8)
    assert '\nif __name__ == "__main__":\n    print(1)\n' in newSources["mod.py"]


def test_a_print_of_many_lines_is_commented_whole():
    block = '    test_first()\n    test_last()\n    print(\n        "all tests passed"\n    )\n'
    tests = "def test_first():\n    assert 1\n\n\ndef test_last():\n    assert 2\n\n\n"
    _, newSources = splitMod({"mod.py": tests + 'if __name__ == "__main__":\n' + block}, 7)
    assert '#     print(\n#         "all tests passed"\n#     )' in newSources["mod.py"]


def test_an_import_that_only_the_moved_code_used_leaves_the_old_file():
    source = (
        "import json\nimport os\n\n\ndef first():\n    return os.sep\n\n\n"
        "def last():\n    return json.dumps(1)\n"
    )
    _, newSources = splitMod({"mod.py": source}, 8, "import mod, modPart2")
    assert newSources["mod.py"].startswith("import os\n")
    assert "json" not in newSources["mod.py"]
    assert newSources["modPart2.py"].startswith("import json\n\n\ndef last():")


def test_shared_module_state_leaves_the_file_to_the_helper():
    source = "STATE = []\n\n\ndef first():\n    return STATE\n\n\ndef last():\n    return STATE\n"
    newPath, newSources = splitMod({"mod.py": source}, 6)
    assert newPath is None
    assert newSources == {"mod.py": source}


def test_an_import_cycle_leaves_the_file_to_the_helper():
    # the moved function calls a class that stays
    source = "class Thing:\n    pass\n\n\ndef last():\n    return Thing()\n"
    newPath, _ = splitMod({"mod.py": source}, 5)
    assert newPath is None


# the old file now imports the moved name: test_pythonSplitPicker.py
# def test_an_attribute_use_of_a_moved_function_leaves_the_file_to_the_helper():
#     sources = {
#         "mod.py": "def first():\n    return 1\n\n\ndef last():\n    return 2\n",
#         "use.py": "import mod\n\nmod.last()\n",
#     }
#     newPath, newSources = splitMod(sources, 5)
#     assert newPath is None
#     assert newSources == sources
