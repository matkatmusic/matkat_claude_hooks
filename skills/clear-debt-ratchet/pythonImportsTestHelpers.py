# test-helpers
import tempfile
from pathlib import Path

from pythonImports import formatImports


def writeRepo(folder: Path, sources: dict[str, str]) -> None:
    (folder / ".git").mkdir()
    for relativePath, source in sources.items():
        path = folder / relativePath
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(source, encoding="utf-8")


def formatFooBarRename(
    sources: dict[str, str], renamedName: str, importerName: str
) -> tuple[str, list[str]]:
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        writeRepo(folder, sources)
        oldPath = folder / renamedName
        renames = {str(oldPath): str(oldPath.with_name("fooBar.py"))}
        importer = {"path": str(folder / importerName), "source": sources[importerName]}
        request = {"repoRoot": folderText, "renames": renames, "files": [importer]}
        answer = formatImports(request)
    return answer["files"][0]["source"], answer["unresolvedLines"]


def formatPatchedSource(source: str) -> str:
    sources = {"foo_bar.py": "", "use.py": source}
    patchedSource, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    return patchedSource
