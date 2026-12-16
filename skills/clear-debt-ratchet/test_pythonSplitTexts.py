import ast
from pathlib import Path

from pythonSplitTexts import formatNewSource, formatOwnSources


def test_the_new_file_takes_only_the_imports_it_uses():
    body = ast.parse("from __future__ import annotations\nimport json, os\n").body
    newText = formatNewSource(body, {"os"}, "def last():\n    return os.sep\n")
    imports = "from __future__ import annotations\nimport os\n\n\n"
    assert newText == imports + "def last():\n    return os.sep\n"


def test_the_new_file_does_not_import_a_name_that_only_a_string_holds():
    # the moved test names fn only as a dictionary key text, so the new file needs no import of fn.
    source = (
        "from unittest import mock\n"
        "from mod import fn, other\n"
        "\n\n"
        "def first():\n    return other()\n"
        "\n\n"
        "def test_last():\n    fakes = {\"fn\": mock.Mock()}\n    return fakes\n"
    )
    body = ast.parse(source).body
    paths = (Path("a.py"), Path("aPart2.py"))
    newSources = formatOwnSources(source.encode("utf-8"), paths, [body[3]], body[:3], set())
    newText = newSources[Path("aPart2.py")].decode("utf-8")
    assert newText.startswith("from unittest import mock\n\n\ndef test_last")


def test_the_new_file_imports_the_names_that_a_string_annotation_reads():
    # the moved test reads Path in an argument annotation, Result in a return annotation, and Item in a variable annotation, all as strings.
    source = (
        "from pathlib import Path\n"
        "from mod import Item, Result, other\n"
        "\n\n"
        "def first():\n    return other()\n"
        "\n\n"
        "def test_last(p: \"Path\") -> \"Result\":\n    x: \"Item\" = None\n    return {\"other\": x}\n"
    )
    body = ast.parse(source).body
    paths = (Path("a.py"), Path("aPart2.py"))
    newSources = formatOwnSources(source.encode("utf-8"), paths, [body[3]], body[:3], set())
    newText = newSources[Path("aPart2.py")].decode("utf-8")
    assert newText.startswith("from pathlib import Path\nfrom mod import Item, Result\n\n\ndef test_last")


def test_the_new_file_imports_the_name_in_an_optional_string_annotation():
    # the moved test reads Path in the string inside Optional[...].
    source = (
        "from pathlib import Path\n"
        "from typing import Optional\n"
        "\n\n"
        "def first():\n    return 1\n"
        "\n\n"
        "def test_last(p: Optional[\"Path\"]):\n    return p\n"
    )
    body = ast.parse(source).body
    paths = (Path("a.py"), Path("aPart2.py"))
    newSources = formatOwnSources(source.encode("utf-8"), paths, [body[3]], body[:3], set())
    newText = newSources[Path("aPart2.py")].decode("utf-8")
    assert newText.startswith("from pathlib import Path\nfrom typing import Optional\n\n\ndef test_last")


def test_a_literal_annotation_with_text_values_does_not_stop_the_split_or_bring_imports():
    # the moved test has Literal["a b"], typing.Literal["x y"] and a value "fn" that is the name of an import.
    source = (
        "import typing\n"
        "from typing import Literal\n"
        "from mod import fn\n"
        "\n\n"
        "def first():\n    return 1\n"
        "\n\n"
        "def test_last(a: Literal[\"a b\", \"fn\"], b: typing.Literal[\"x y\"]):\n    return a, b\n"
    )
    body = ast.parse(source).body
    paths = (Path("a.py"), Path("aPart2.py"))
    newSources = formatOwnSources(source.encode("utf-8"), paths, [body[4]], body[:4], set())
    newText = newSources[Path("aPart2.py")].decode("utf-8")
    assert newText.startswith("import typing\nfrom typing import Literal\n\n\ndef test_last")
