import os
from unittest import mock

from pythonImportsTestHelpers import formatFooBarRename


def test_a_plain_import_keeps_the_old_name_as_alias():
    # temp folder with foo_bar.py
    sources = {"foo_bar.py": "", "use.py": "import foo_bar\n"}
    source, unresolved = formatFooBarRename(sources, "foo_bar.py", "use.py")
    # 'import foo_bar' becomes 'import fooBar as foo_bar'
    assert source == "import fooBar as foo_bar\n"
    assert unresolved == []


def test_a_from_import_of_a_renamed_module_changes_the_module():
    sources = {"pkg/foo_bar.py": "", "use.py": "from pkg.foo_bar import x\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "use.py")
    assert source == "from pkg.fooBar import x\n"


def test_a_relative_from_import_changes_the_module():
    sources = {"pkg/foo_bar.py": "", "pkg/use.py": "from .foo_bar import x\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "pkg/use.py")
    assert source == "from .fooBar import x\n"


def test_an_imported_submodule_keeps_its_old_name_as_alias():
    sources = {"pkg/foo_bar.py": "", "pkg/use.py": "from . import foo_bar\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "pkg/use.py")
    assert source == "from . import fooBar as foo_bar\n"


def test_a_line_with_a_two_byte_letter_before_the_import_changes_correctly():
    sources = {"foo_bar.py": "", "use.py": "é = 1; import foo_bar\n"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "é = 1; import fooBar as foo_bar\n"


def test_a_library_import_does_not_change():
    sources = {"foo_bar.py": "", "use.py": "import json\n"}
    source, unresolved = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "import json\n"
    assert unresolved == []


def test_an_import_resolved_through_a_pyproject_pythonpath_changes():
    # foo_bar.py in lib/, importer in app/, pyproject.toml pythonpath = ['lib']
    settingsText = '[tool.pytest.ini_options]\npythonpath = ["lib"]\n'
    sources = {
        "lib/foo_bar.py": "",
        "app/use.py": "import foo_bar\n",
        "pyproject.toml": settingsText,
    }
    source, _ = formatFooBarRename(sources, "lib/foo_bar.py", "app/use.py")
    assert source == "import fooBar as foo_bar\n"


def test_an_import_resolved_through_PYTHONPATH_changes():
    sources = {"lib/foo_bar.py": "", "app/use.py": "import foo_bar\n"}
    with mock.patch.dict(os.environ, {"PYTHONPATH": "lib"}):
        source, _ = formatFooBarRename(sources, "lib/foo_bar.py", "app/use.py")
    assert source == "import fooBar as foo_bar\n"


def test_an_import_that_does_not_resolve_is_reported():
    sources = {"lib/foo_bar.py": "", "app/use.py": "import foo_bar\n"}
    source, unresolved = formatFooBarRename(sources, "lib/foo_bar.py", "app/use.py")
    assert source == "import foo_bar\n"
    assert unresolved == ["left for you: app/use.py:1: import foo_bar"]


def test_an_import_with_two_matches_is_reported_and_unchanged():
    # foo_bar.py beside the importer and in src/
    sources = {
        "foo_bar.py": "",
        "src/foo_bar.py": "",
        "use.py": "import foo_bar\n",
    }
    source, unresolved = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "import foo_bar\n"
    assert unresolved == ["left for you: use.py:1: import foo_bar"]
