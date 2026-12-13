import ast

from pythonImportNames import listModuleNames, listOldStems


def test_only_a_python_rename_gives_an_old_stem():
    renames = {"/r/foo_bar.py": "/r/fooBar.py", "/r/bad_name.ts": "/r/badName.ts"}
    assert listOldStems(renames) == {"foo_bar"}


def test_a_from_import_gives_its_module_and_each_name():
    statement = ast.parse("from pkg.mod import run\n").body[0]
    expected = [("pkg.mod", ["pkg", "mod"]), ("pkg.mod.run", ["run"])]
    assert listModuleNames(statement) == expected
