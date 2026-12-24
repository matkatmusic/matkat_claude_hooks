import json
import subprocess
import sys
from pathlib import Path

from renamePythonFunctionTestHelpers import getDefinition, renameUserCheck


def test_the_definition_and_its_calls_get_the_new_name():
    # one file with def userCheck and a call
    run, sources = renameUserCheck({"mod.py": getDefinition() + "userCheck()\n"})
    # both read validateUser
    expected = "def validateUser():\n    return 1\nvalidateUser()\n"
    assert sources["mod.py"] == expected, run.stderr
    assert json.loads(run.stdout) == {"changedFiles": 1, "notes": []}


def test_the_all_list_gets_the_new_name():
    run, sources = renameUserCheck(
        {"mod.py": "__all__ = ['userCheck']\n" + getDefinition()}
    )
    assert sources["mod.py"].startswith("__all__ = ['validateUser']\n"), run.stderr


def test_a_name_the_file_does_not_define_is_rejected():
    run, _ = renameUserCheck({"mod.py": "def other():\n    return 1\n"})
    assert run.returncode != 0
    assert "exports no function" in run.stderr


def test_a_refusal_prints_one_line_and_exits_with_3():
    # a method is not a top-level function, so the tool refuses it
    # source = "class Box:\n    def userCheck(self):\n        return 1\n"
    # the tool renames a method now, so a method of a class with a base is the refusal
    source = "class Box(Base):\n    def userCheck(self):\n        return 1\n"
    run, _ = renameUserCheck({"mod.py": source})
    assert run.returncode == 3
    assert len(run.stderr.strip().splitlines()) == 1, run.stderr
    # assert "exports no function userCheck" in run.stderr
    assert "has a base class that can use userCheck" in run.stderr


def test_an_error_that_is_not_a_refusal_keeps_its_traceback():
    # a request without keys is a fault of the caller
    scriptPath = Path(__file__).with_name("renamePythonFunction.py")
    run = subprocess.run(
        [sys.executable, "-B", str(scriptPath)],
        input="{}",
        capture_output=True,
        text=True,
    )
    assert run.returncode == 1
    assert "Traceback" in run.stderr


def test_a_new_name_that_is_taken_is_rejected():
    source = getDefinition() + "validateUser = 1\n"
    run, sources = renameUserCheck({"mod.py": source})
    assert run.returncode != 0
    assert "already has the name" in run.stderr
    assert sources["mod.py"] == source


def test_a_parameter_with_the_old_name_stops_the_rename():
    source = getDefinition() + "def other(userCheck):\n    return userCheck\n"
    run, sources = renameUserCheck({"mod.py": source})
    assert run.returncode != 0
    assert "a second time" in run.stderr
    assert sources["mod.py"] == source


def test_a_pytest_fixture_is_not_renamed():
    source = "import pytest\n\n@pytest.fixture\n" + getDefinition()
    run, sources = renameUserCheck({"mod.py": source})
    assert run.returncode != 0
    assert "pytest fixture" in run.stderr
    assert sources["mod.py"] == source


def test_a_decorated_function_is_renamed_and_noted():
    run, sources = renameUserCheck({"mod.py": "@cached\n" + getDefinition()})
    assert "def validateUser" in sources["mod.py"], run.stderr
    note = "leftover: mod.py:2: userCheck has a decorator."
    assert json.loads(run.stdout)["notes"] == [
        note + " A framework can use the function name."
    ]
