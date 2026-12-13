import json

from renamePythonFunctionTestHelpers import getDefinition, renameUserCheck


def test_a_from_import_and_its_calls_get_the_new_name():
    use = "from mod import userCheck\nuserCheck()\n"
    run, sources = renameUserCheck({"mod.py": getDefinition(), "use.py": use})
    expected = "from mod import validateUser\nvalidateUser()\n"
    assert sources["use.py"] == expected, run.stderr
    assert json.loads(run.stdout) == {"changedFiles": 2, "notes": []}


def test_an_aliased_import_keeps_its_alias():
    use = "from mod import userCheck as check\ncheck()\n"
    run, sources = renameUserCheck({"mod.py": getDefinition(), "use.py": use})
    expected = "from mod import validateUser as check\ncheck()\n"
    assert sources["use.py"] == expected, run.stderr


def test_a_module_attribute_call_gets_the_new_name():
    use = "import mod\nmod.userCheck()\n"
    run, sources = renameUserCheck({"mod.py": getDefinition(), "use.py": use})
    assert sources["use.py"] == "import mod\nmod.validateUser()\n", run.stderr


def test_a_re_export_through_a_package_gets_the_new_name():
    # pkg/__init__.py re-exports; a third file imports from pkg
    files = {
        "mod.py": getDefinition(),
        "pkg/__init__.py": "from mod import userCheck\n__all__ = ['userCheck']\n",
        "use.py": "from pkg import userCheck\nuserCheck()\n",
    }
    run, sources = renameUserCheck(files)
    initText = "from mod import validateUser\n__all__ = ['validateUser']\n"
    assert sources["pkg/__init__.py"] == initText, run.stderr
    assert sources["use.py"] == "from pkg import validateUser\nvalidateUser()\n"


def test_a_star_import_and_its_re_export_get_the_new_name():
    # pkg/__init__.py holds no old name, but a third file imports it from pkg
    files = {
        "mod.py": getDefinition(),
        "pkg/__init__.py": "from mod import *\n",
        "use.py": "from pkg import userCheck\nuserCheck()\n",
    }
    run, sources = renameUserCheck(files)
    assert sources["use.py"] == "from pkg import validateUser\nvalidateUser()\n"


def test_an_alias_equal_to_the_old_name_is_renamed_too():
    # 'userCheck as userCheck' re-exports the name, so both sides change
    files = {
        "mod.py": getDefinition(),
        "again.py": "from mod import userCheck as userCheck\n",
    }
    run, sources = renameUserCheck(files)
    expected = "from mod import validateUser as validateUser\n"
    assert sources["again.py"] == expected, run.stderr


def test_the_same_name_of_another_module_stays():
    otherUse = "from other import userCheck\nimport other\nother.userCheck()\n"
    files = {"mod.py": getDefinition(), "other.py": getDefinition(), "use.py": otherUse}
    run, sources = renameUserCheck(files)
    assert sources["other.py"] == getDefinition(), run.stderr
    assert sources["use.py"] == otherUse


def test_an_ambiguous_import_of_the_function_is_noted():
    # mod.py beside the importer and in src/
    use = "from mod import userCheck\nuserCheck()\n"
    files = {"mod.py": getDefinition(), "src/mod.py": getDefinition(), "use.py": use}
    run, sources = renameUserCheck(files)
    assert sources["use.py"] == use, run.stderr
    note = "left for you: use.py:1: from mod import userCheck"
    assert json.loads(run.stdout)["notes"] == [note]


def test_a_taken_name_in_an_importer_stops_every_write():
    use = "from mod import userCheck\nvalidateUser = 1\n"
    run, sources = renameUserCheck({"mod.py": getDefinition(), "use.py": use})
    assert run.returncode != 0
    assert "already has the name" in run.stderr
    assert sources == {"mod.py": getDefinition(), "use.py": use}


def test_an_import_from_the_package_itself_gets_the_new_name():
    # 'from . import userCheck' reads pkg/__init__.py, not the file pkg.py
    files = {
        "mod.py": getDefinition(),
        "pkg/__init__.py": "from mod import userCheck\n",
        "pkg/use.py": "from . import userCheck\nuserCheck()\n",
        "pkg.py": "",
    }
    run, sources = renameUserCheck(files)
    expected = "from . import validateUser\nvalidateUser()\n"
    assert sources["pkg/use.py"] == expected, run.stderr
