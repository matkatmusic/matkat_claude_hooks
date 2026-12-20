import os
from unittest import mock

from pythonImportsTestHelpers import formatFooBarRename


def test_a_plain_import_changes_to_the_new_name():
    # temp folder with foo_bar.py
    sources = {"foo_bar.py": "", "use.py": "import foo_bar\n"}
    source, unresolved = formatFooBarRename(sources, "foo_bar.py", "use.py")
    # 'import foo_bar' becomes 'import fooBar'
    assert source == "import fooBar\n"
    assert unresolved == []


def test_a_use_of_a_plainly_imported_module_follows_the_new_name():
    sources = {"foo_bar.py": "", "use.py": "import foo_bar\nfoo_bar.run()\n"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "import fooBar\nfooBar.run()\n"


def test_an_aliased_import_changes_only_the_import_line():
    sources = {"foo_bar.py": "", "use.py": "import foo_bar as fb\nfb.run()\n"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "import fooBar as fb\nfb.run()\n"


def test_a_function_argument_with_the_module_name_is_not_a_use():
    body = "def f(foo_bar):\n    return foo_bar.x\n"
    sources = {"foo_bar.py": "", "use.py": f"import foo_bar\n{body}foo_bar.run()\n"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == f"import fooBar\n{body}fooBar.run()\n"


def test_a_local_variable_with_the_module_name_is_not_a_use():
    body = "def f():\n    foo_bar = 1\n    return foo_bar\n"
    sources = {"foo_bar.py": "", "use.py": f"import foo_bar\n{body}foo_bar.run()\n"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == f"import fooBar\n{body}fooBar.run()\n"


def test_an_attribute_with_the_module_name_is_not_a_use():
    sources = {"foo_bar.py": "", "use.py": "import foo_bar\nself.foo_bar = foo_bar\nx.foo_bar.run()\n"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "import fooBar\nself.foo_bar = fooBar\nx.foo_bar.run()\n"


def test_a_string_with_the_module_name_does_not_change():
    text = 'code = f"import foo_bar, pathlib"\nrun([f"{tmp}/foo_bar.py"])\n'
    sources = {"foo_bar.py": "", "use.py": f"import foo_bar\n{text}"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == f"import fooBar\n{text}"


def test_a_monkey_patch_use_of_the_module_follows_the_new_name():
    uses = "foo_bar.run = lambda: 1\nsaved = vars(foo_bar).copy()\nfoo_bar.__dict__.update(saved)\n"
    sources = {"foo_bar.py": "", "use.py": f"import foo_bar\n{uses}"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == f"import fooBar\n{uses.replace('foo_bar', 'fooBar')}"


def test_a_relative_submodule_import_use_follows_the_new_name():
    sources = {"pkg/foo_bar.py": "", "pkg/use.py": "from . import foo_bar\nfoo_bar.run()\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "pkg/use.py")
    assert source == "from . import fooBar\nfooBar.run()\n"


def test_an_all_entry_of_a_submodule_import_follows_the_new_name():
    text = "from . import foo_bar\n__all__ = ['foo_bar']\n"
    sources = {"pkg/foo_bar.py": "", "pkg/use.py": text}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "pkg/use.py")
    assert source == "from . import fooBar\n__all__ = ['fooBar']\n"


def test_a_from_import_of_a_renamed_module_changes_the_module():
    sources = {"pkg/foo_bar.py": "", "use.py": "from pkg.foo_bar import x\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "use.py")
    assert source == "from pkg.fooBar import x\n"


def test_a_relative_from_import_changes_the_module():
    sources = {"pkg/foo_bar.py": "", "pkg/use.py": "from .foo_bar import x\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "pkg/use.py")
    assert source == "from .fooBar import x\n"


def test_an_imported_submodule_changes_to_the_new_name():
    sources = {"pkg/foo_bar.py": "", "pkg/use.py": "from . import foo_bar\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "pkg/use.py")
    assert source == "from . import fooBar\n"


def test_an_aliased_submodule_import_changes_only_the_import_line():
    sources = {"pkg/foo_bar.py": "", "pkg/use.py": "from . import foo_bar as fb\nfb.run()\n"}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "pkg/use.py")
    assert source == "from . import fooBar as fb\nfb.run()\n"


def test_a_line_with_a_two_byte_letter_before_the_import_changes_correctly():
    sources = {"foo_bar.py": "", "use.py": "é = 1; import foo_bar\nfoo_bar.run()\n"}
    source, _ = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "é = 1; import fooBar\nfooBar.run()\n"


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
    assert source == "import fooBar\n"


def test_an_import_resolved_through_PYTHONPATH_changes():
    sources = {"lib/foo_bar.py": "", "app/use.py": "import foo_bar\n"}
    with mock.patch.dict(os.environ, {"PYTHONPATH": "lib"}):
        source, _ = formatFooBarRename(sources, "lib/foo_bar.py", "app/use.py")
    assert source == "import fooBar\n"


def test_an_import_that_does_not_resolve_is_reported():
    sources = {"lib/foo_bar.py": "", "app/use.py": "import foo_bar\n"}
    source, unresolved = formatFooBarRename(sources, "lib/foo_bar.py", "app/use.py")
    assert source == "import foo_bar\n"
    assert unresolved == ["leftover: app/use.py:1: import foo_bar"]


def test_a_use_of_an_import_that_does_not_resolve_does_not_change():
    sources = {"lib/foo_bar.py": "", "app/use.py": "import foo_bar\nfoo_bar.run()\n"}
    source, _ = formatFooBarRename(sources, "lib/foo_bar.py", "app/use.py")
    assert source == "import foo_bar\nfoo_bar.run()\n"


def test_an_import_with_two_matches_is_reported_and_unchanged():
    # foo_bar.py beside the importer and in src/
    sources = {
        "foo_bar.py": "",
        "src/foo_bar.py": "",
        "use.py": "import foo_bar\n",
    }
    source, unresolved = formatFooBarRename(sources, "foo_bar.py", "use.py")
    assert source == "import foo_bar\n"
    assert unresolved == ["leftover: use.py:1: import foo_bar"]
