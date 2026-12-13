from pythonImportsTestHelpers import formatFooBarRename, formatPatchedSource


def test_a_monkeypatch_setattr_target_gets_the_new_module_name():
    source = 'monkeypatch.setattr("foo_bar.run", 1)\n'
    assert formatPatchedSource(source) == 'monkeypatch.setattr("fooBar.run", 1)\n'


def test_a_monkeypatch_delattr_target_gets_the_new_module_name():
    source = 'monkeypatch.delattr("foo_bar.run")\n'
    assert formatPatchedSource(source) == 'monkeypatch.delattr("fooBar.run")\n'


def test_a_patch_target_gets_the_new_module_name():
    source = 'patch("foo_bar.run")\n'
    assert formatPatchedSource(source) == 'patch("fooBar.run")\n'


def test_a_mock_patch_target_gets_the_new_module_name():
    source = 'mock.patch("foo_bar.run")\n'
    assert formatPatchedSource(source) == 'mock.patch("fooBar.run")\n'


def test_a_unittest_mock_patch_target_gets_the_new_module_name():
    source = 'unittest.mock.patch("foo_bar.run")\n'
    assert formatPatchedSource(source) == 'unittest.mock.patch("fooBar.run")\n'


def test_a_mocker_patch_target_gets_the_new_module_name():
    source = 'mocker.patch("foo_bar.run")\n'
    assert formatPatchedSource(source) == 'mocker.patch("fooBar.run")\n'


def test_a_patch_decorator_target_gets_the_new_module_name():
    source = '@patch("foo_bar.run")\ndef check_run(run):\n    pass\n'
    expected = '@patch("fooBar.run")\ndef check_run(run):\n    pass\n'
    assert formatPatchedSource(source) == expected


def test_a_patch_target_in_a_with_statement_gets_the_new_module_name():
    source = 'with patch("foo_bar.run"):\n    pass\n'
    assert formatPatchedSource(source) == 'with patch("fooBar.run"):\n    pass\n'


def test_a_patch_dict_target_gets_the_new_module_name():
    source = 'patch.dict("foo_bar.table", {})\n'
    assert formatPatchedSource(source) == 'patch.dict("fooBar.table", {})\n'


def test_a_mock_patch_dict_target_gets_the_new_module_name():
    source = 'mock.patch.dict("foo_bar.table", {})\n'
    assert formatPatchedSource(source) == 'mock.patch.dict("fooBar.table", {})\n'


def test_a_patch_multiple_module_name_alone_is_changed():
    source = 'patch.multiple("foo_bar", run=1)\n'
    assert formatPatchedSource(source) == 'patch.multiple("fooBar", run=1)\n'


def test_an_import_module_name_alone_is_changed():
    source = 'importlib.import_module("foo_bar")\n'
    assert formatPatchedSource(source) == 'importlib.import_module("fooBar")\n'


def test_a_longer_target_keeps_its_tail():
    source = 'importlib.import_module("foo_bar.x.y")\n'
    assert formatPatchedSource(source) == 'importlib.import_module("fooBar.x.y")\n'


def test_only_the_module_part_of_a_target_changes():
    # the import keeps the old name as an alias, so the attribute keeps its name
    source = 'patch("foo_bar.foo_bar.x")\n'
    assert formatPatchedSource(source) == 'patch("fooBar.foo_bar.x")\n'


def test_a_dotted_module_in_a_folder_is_changed():
    sources = {"pkg/foo_bar.py": "", "use.py": 'patch("pkg.foo_bar.x")\n'}
    source, _ = formatFooBarRename(sources, "pkg/foo_bar.py", "use.py")
    assert source == 'patch("pkg.fooBar.x")\n'


def test_a_longer_name_that_holds_the_old_name_is_unchanged():
    kept = 'patch("foo_bars.x")\npatch("my_foo_bar.x")\n'
    source = kept + 'patch("foo_bar.x")\n'
    assert formatPatchedSource(source) == kept + 'patch("fooBar.x")\n'


def test_a_target_that_is_not_one_plain_string_is_unchanged():
    # an f-string, a joined string, a variable, two strings side by side
    kept = (
        'patch(f"foo_bar.{name}")\n'
        'patch("foo_bar." + name)\n'
        "patch(name)\n"
        'patch("foo_bar." "x")\n'
    )
    source = kept + 'patch("foo_bar.x")\n'
    assert formatPatchedSource(source) == kept + 'patch("fooBar.x")\n'


def test_a_string_that_is_not_a_patch_target_is_unchanged():
    # a log text, a dict key, a second argument, a keyword argument
    kept = (
        'print("foo_bar.x")\n'
        'table = {"foo_bar.x": 1}\n'
        'patch("os.sep", "foo_bar.x")\n'
        'patch(target="foo_bar.x")\n'
    )
    source = kept + 'patch("foo_bar.x")\n'
    assert formatPatchedSource(source) == kept + 'patch("fooBar.x")\n'


def test_each_quote_style_is_kept():
    source = "patch('foo_bar.x')\npatch('''foo_bar.x''')\n"
    expected = "patch('fooBar.x')\npatch('''fooBar.x''')\n"
    assert formatPatchedSource(source) == expected


def test_a_raw_or_byte_string_target_is_unchanged():
    kept = 'patch(r"foo_bar.x")\npatch(b"foo_bar.x")\n'
    source = kept + 'patch("foo_bar.x")\n'
    assert formatPatchedSource(source) == kept + 'patch("fooBar.x")\n'


def test_a_patch_object_name_is_unchanged():
    kept = 'patch.object(table, "foo_bar")\n'
    source = kept + 'patch("foo_bar.x")\n'
    assert formatPatchedSource(source) == kept + 'patch("fooBar.x")\n'
