import os
import tomllib
from pathlib import Path


def listProjectFolders(importerPath: Path) -> list[Path]:
    projectFolders = []
    for folder in importerPath.parents:
        projectFolders.append(folder)
        gitPath = folder / ".git"
        isRepoRoot = gitPath.exists()
        if isRepoRoot:
            break
    return projectFolders


def readSetting(settings: dict, dottedKey: str) -> object:
    value = settings
    for key in dottedKey.split("."):
        isTable = isinstance(value, dict)
        if not isTable:
            return {}
        value = value.get(key, {})
    return value


def listSettingTexts(settings: dict, dottedKey: str) -> list[str]:
    value = readSetting(settings, dottedKey)
    if isinstance(value, str):
        return value.split()
    return list(value)


def listNamedRoots(settings: dict) -> list[str]:
    namedRoots = listSettingTexts(settings, "tool.pytest.ini_options.pythonpath")
    namedRoots.extend(listSettingTexts(settings, "tool.pyright.extraPaths"))
    namedRoots.extend(listSettingTexts(settings, "tool.setuptools.packages.find.where"))
    packageFolders = readSetting(settings, "tool.setuptools.package-dir")
    namedRoots.extend(packageFolders.values())
    for package in readSetting(settings, "tool.poetry.packages"):
        namedRoots.append(package.get("from", "."))
    return namedRoots


def listPyprojectRoots(projectFolder: Path) -> list[Path]:
    settingsPath = projectFolder / "pyproject.toml"
    isFile = settingsPath.is_file()
    if not isFile:
        return []
    settingsText = settingsPath.read_text(encoding="utf-8")
    settings = tomllib.loads(settingsText)
    roots = []
    for namedRoot in listNamedRoots(settings):
        # roots.append(projectFolder / namedRoot)
        # normpath removes "..", as TypeScript resolve() does, and follows no link
        roots.append(Path(os.path.normpath(projectFolder / namedRoot)))
    return roots


def listPythonPathRoots(repoRoot: Path) -> list[Path]:
    pathText = os.environ.get("PYTHONPATH", "")
    roots = []
    for entry in pathText.split(os.pathsep):
        if entry != "":
            # roots.append(repoRoot / entry)
            roots.append(Path(os.path.normpath(repoRoot / entry)))
    return roots


def listSearchFolders(importerPath: Path) -> list[Path]:
    # ponytail: pyproject.toml and PYTHONPATH only; no setup.cfg, pytest.ini or .pth files
    projectFolders = listProjectFolders(importerPath)
    searchFolders = []
    for folder in projectFolders:
        searchFolders.append(folder)
        searchFolders.append(folder / "src")
    for folder in projectFolders:
        searchFolders.extend(listPyprojectRoots(folder))
    searchFolders.extend(listPythonPathRoots(projectFolders[-1]))
    return searchFolders
