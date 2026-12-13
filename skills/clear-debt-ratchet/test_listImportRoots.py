import os
import tempfile
import tomllib
import unittest
from pathlib import Path
from unittest import mock

from listImportRoots import listSearchFolders


def test_listSearchFolders_holds_a_pyproject_pythonpath_folder():
    with tempfile.TemporaryDirectory() as folderText:
        # temp repo with pyproject.toml pythonpath = ["lib"]
        folder = Path(folderText)
        (folder / ".git").mkdir()
        settingsText = '[tool.pytest.ini_options]\npythonpath = ["lib"]\n'
        (folder / "pyproject.toml").write_text(settingsText)
        # assert lib is a search folder
        assert folder / "lib" in listSearchFolders(folder / "a.py")


def test_listSearchFolders_accepts_a_setuptools_package_list():
    with tempfile.TemporaryDirectory() as folderText:
        # temp repo with pyproject.toml [tool.setuptools] packages = ["a"]
        folder = Path(folderText)
        (folder / ".git").mkdir()
        settingsText = '[tool.setuptools]\npackages = ["a"]\n'
        (folder / "pyproject.toml").write_text(settingsText)
        # assert the search folders come back with no error
        assert folder in listSearchFolders(folder / "a.py")


def test_listSearchFolders_removes_dot_dot_from_a_named_folder():
    with tempfile.TemporaryDirectory() as folderText:
        # temp repo with tools/pyproject.toml pythonpath = ["../lib"]
        folder = Path(folderText)
        (folder / ".git").mkdir()
        (folder / "tools").mkdir()
        settingsText = '[tool.pytest.ini_options]\npythonpath = ["../lib"]\n'
        (folder / "tools" / "pyproject.toml").write_text(settingsText)
        # the TypeScript resolve() key holds no "..", so assert lib is a search folder
        assert folder / "lib" in listSearchFolders(folder / "tools" / "a.py")


def test_listSearchFolders_holds_a_PYTHONPATH_folder():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        (folder / ".git").mkdir()
        (folder / "tests").mkdir()
        # set PYTHONPATH to a relative folder
        with mock.patch.dict(os.environ, {"PYTHONPATH": "lib"}):
            searchFolders = listSearchFolders(folder / "tests" / "a.py")
        # assert that folder below the repo root is a search folder
        assert folder / "lib" in searchFolders


def test_listSearchFolders_removes_dot_dot_from_a_PYTHONPATH_folder():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText) / "repo"
        (folder / ".git").mkdir(parents=True)
        # set PYTHONPATH to a folder beside the repo
        with mock.patch.dict(os.environ, {"PYTHONPATH": "../lib"}):
            searchFolders = listSearchFolders(folder / "a.py")
        # the TypeScript resolve() key holds no "..", so assert lib is a search folder
        assert Path(folderText) / "lib" in searchFolders


def test_listSearchFolders_throws_on_a_broken_pyproject():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        (folder / ".git").mkdir()
        (folder / "pyproject.toml").write_text("[tool\n")
        # assert the read throws
        with unittest.TestCase().assertRaises(tomllib.TOMLDecodeError):
            listSearchFolders(folder / "a.py")
