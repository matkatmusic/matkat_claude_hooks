from pathlib import Path

from renamePythonFunctionTestHelpers import getDefinition, renameUserCheck, renameWithTest
from renamePythonImporters import listDottedSuffixes


def test_a_code_string_with_a_module_prefix_gets_the_new_name():
    newText = renameWithTest('import mod\nrun("mod.userCheck = None")\n')
    assert newText == 'import mod\nrun("mod.validateUser = None")\n'


def test_a_string_in_a_file_with_no_import_gets_the_new_name():
    newText = renameWithTest('run("import mod; mod.userCheck()")\n')
    assert newText == 'run("import mod; mod.validateUser()")\n'


def test_a_patch_target_string_gets_the_new_name():
    newText = renameWithTest('patch("mod.userCheck")\n')
    assert newText == 'patch("mod.validateUser")\n'


def test_a_string_with_an_import_alias_prefix_gets_the_new_name():
    newText = renameWithTest('import mod as helpers\npatch("helpers.userCheck")\n')
    assert newText == 'import mod as helpers\npatch("helpers.validateUser")\n'


def test_a_prefix_of_a_module_that_passes_the_name_on_gets_the_new_name():
    extra = {"pkg/other.py": "from mod import userCheck\n"}
    newText = renameWithTest('patch("pkg.other.userCheck")\n', extra)
    assert newText == 'patch("pkg.other.validateUser")\n'


def test_a_string_of_the_defining_file_gets_the_new_name():
    source = getDefinition() + 'NOTE = "call mod.userCheck first"\n'
    run, sources = renameUserCheck({"mod.py": source})
    assert 'NOTE = "call mod.validateUser first"\n' in sources["mod.py"], run.stderr


def test_a_prefix_after_an_escaped_line_break_gets_the_new_name():
    newText = renameWithTest('run("import mod\\nmod.userCheck()")\n')
    assert newText == 'run("import mod\\nmod.validateUser()")\n'


def test_an_f_string_with_a_module_prefix_gets_the_new_name():
    newText = renameWithTest('run(f"mod.userCheck({1})")\n')
    assert newText == 'run(f"mod.validateUser({1})")\n'


def test_the_prefix_of_another_function_stays():
    extra = {"twin.py": getDefinition()}
    newText = renameWithTest('patch("twin.userCheck")\n', extra)
    assert newText == 'patch("twin.userCheck")\n'


def test_a_stem_that_two_modules_have_stays():
    extra = {"other/mod.py": getDefinition()}
    newText = renameWithTest('patch("mod.userCheck")\n', extra)
    assert newText == 'patch("mod.userCheck")\n'


def test_a_string_with_no_prefix_stays():
    newText = renameWithTest('run("userCheck()")\n')
    assert newText == 'run("userCheck()")\n'


def test_a_prefix_behind_another_name_stays():
    newText = renameWithTest('run("self.mod.userCheck()")\n')
    assert newText == 'run("self.mod.userCheck()")\n'


def test_a_longer_name_stays():
    newText = renameWithTest('patch("mod.userCheckAll")\n')
    assert newText == 'patch("mod.userCheckAll")\n'


def test_one_string_with_both_twins_changes_only_the_renamed_one():
    extra = {"twin.py": getDefinition()}
    newText = renameWithTest('run("mod.userCheck = twin.userCheck")\n', extra)
    assert newText == 'run("mod.validateUser = twin.userCheck")\n'


def test_a_plain_word_in_a_sentence_stays():
    newText = renameWithTest('run("run userCheck first")\n')
    assert newText == 'run("run userCheck first")\n'


def test_a_listed_file_outside_the_project_does_not_stop_the_suffixes():
    request = {"repoRoot": "/tmp/project"}
    assert "mod" in listDottedSuffixes(request, Path("/tmp/elsewhere/mod.py"))


def test_a_doc_string_stays():
    source = 'def test_one():\n    """Calls mod.userCheck."""\n'
    assert renameWithTest(source) == source


def test_a_string_only_change_in_a_file_with_the_new_name_is_not_refused():
    newText = renameWithTest('validateUser = 1\npatch("mod.userCheck")\n')
    assert newText == 'validateUser = 1\npatch("mod.validateUser")\n'
