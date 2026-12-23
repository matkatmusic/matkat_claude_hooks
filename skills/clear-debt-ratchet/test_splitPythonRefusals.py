from splitPythonFileTestHelpers import formatTwoFunctions, splitMod


def test_a_file_that_a_test_copies_by_its_name_is_not_cut():
    # the copy has no part file beside it
    copier = 'import shutil\n\nfor name in ["mod.py"]:\n    shutil.copy(name, "/tmp/x")\n'
    newPath, newSources = splitMod({"mod.py": formatTwoFunctions(), "test_use.py": copier}, 5)
    assert newPath is None
    assert newSources["mod.py"] == formatTwoFunctions()


def test_a_file_that_a_test_copies_by_its_module_file_is_not_cut():
    copier = "from shutil import copy2\n\nimport mod\n\ncopy2(mod.__file__, '/tmp/x')\n"
    newPath, newSources = splitMod({"mod.py": formatTwoFunctions(), "test_use.py": copier}, 5)
    assert newPath is None
    assert newSources["mod.py"] == formatTwoFunctions()


def test_an_unrelated_copy_next_to_the_file_name_does_not_stop_the_cut():
    other = 'import shutil\n\nfirst, second = "a", "b"\ntext = "mod.py"\n\n\ndef save():\n    target = second\n    shutil.copy(first, target)\n'
    newPath, _ = splitMod({"mod.py": formatTwoFunctions(), "use.py": other}, 5)
    assert newPath is not None


def test_a_file_name_that_reaches_the_copy_through_a_parameter_is_not_cut():
    copier = 'import shutil\n\n\ndef take(name):\n    shutil.copy(name, "/tmp/x")\n\n\nif False:\n    take("mod.py")\n'
    newPath, _ = splitMod({"mod.py": formatTwoFunctions(), "test_use.py": copier}, 5)
    assert newPath is None


def test_a_name_read_inside_a_code_text_is_imported_back():
    use = 'import subprocess\nimport sys\n\nsubprocess.run([sys.executable, "-B", "-c", "import mod; mod.last()"], check=True)\n'
    _, newSources = splitMod({"mod.py": formatTwoFunctions(), "use.py": use}, 5, "import use")
    assert "from modPart2 import last" in newSources["mod.py"]


def test_a_name_that_a_code_text_replaces_is_not_read_by_moved_code():
    # the class keeps code in the old file, so fetch and run could both move
    mod = "class Stays:\n    a = 1\n    b = 2\n    c = 3\n\n\ndef fetch():\n    return 1\n\n\ndef run():\n    return fetch()\n"
    code = "import mod; mod.fetch = lambda: 2; assert mod.run() == 2"
    use = f'import subprocess\nimport sys\n\nsubprocess.run([sys.executable, "-B", "-c", "{code}"], check=True)\n'
    _, newSources = splitMod({"mod.py": mod, "use.py": use}, 9, "import use")
    assert "def run" not in newSources.get("modPart2.py", "")


def test_a_name_imported_inside_a_code_text_is_imported_back():
    use = 'import subprocess\nimport sys\n\nsubprocess.run([sys.executable, "-B", "-c", "from mod import first, last"], check=True)\n'
    _, newSources = splitMod({"mod.py": formatTwoFunctions(), "use.py": use}, 5, "import use")
    assert "from modPart2 import last" in newSources["mod.py"]


def test_a_cut_script_still_runs_by_its_path_from_another_folder():
    source = 'def first():\n    return 1\n\n\ndef last():\n    print(first())\n\n\nif __name__ == "__main__":\n    last()\n'
    checkedCode = "import subprocess, sys, os; subprocess.run([sys.executable, '-B', os.path.abspath('mod.py')], cwd='/', check=True)"
    newPath, _ = splitMod({"mod.py": source}, 9, checkedCode)
    assert newPath is not None


def test_a_function_that_reads_its_own_file_path_is_not_moved():
    source = "class Stays:\n    a = 1\n    b = 2\n    c = 3\n\n\ndef last():\n    return __file__\n"
    newPath, _ = splitMod({"mod.py": source}, 6)
    assert newPath is None


def test_a_function_that_reads_only_its_folder_is_moved():
    source = "from pathlib import Path\n\n\nclass Stays:\n    a = 1\n    b = 2\n\n\ndef last():\n    return Path(__file__).resolve().parent\n"
    newPath, _ = splitMod({"mod.py": source}, 9)
    assert newPath is not None


def test_a_dict_copy_next_to_the_file_name_does_not_stop_the_cut():
    other = 'names = {}.copy()\ntext = "mod.py"\n'
    newPath, _ = splitMod({"mod.py": formatTwoFunctions(), "test_use.py": other}, 5)
    assert newPath is not None
