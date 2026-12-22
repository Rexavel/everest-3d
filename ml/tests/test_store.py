import io
import urllib.error

import pytest

from everest_weather.store import Store, StoreError

KEY = "sb_secret_example"


def test_errors_never_reveal_the_key(monkeypatch):
    def refuse(request, timeout):
        raise urllib.error.HTTPError(request.full_url, 403, "Forbidden", {}, io.BytesIO(f'{{"message":"no {KEY}"}}'.encode()))

    monkeypatch.setattr("urllib.request.urlopen", refuse)
    with pytest.raises(StoreError) as caught:
        Store("https://example.supabase.co", KEY).runs()
    assert KEY not in str(caught.value) and "403" in str(caught.value)
    assert caught.value.__cause__ is None


def test_a_public_key_is_rejected():
    with pytest.raises(ValueError):
        Store("https://example.supabase.co", "sb_publishable_x")


def test_a_key_pasted_with_spaces_or_a_new_line_still_works():
    assert Store("https://example.supabase.co\n", f" {KEY}\n")._key == KEY


def test_a_broken_key_is_rejected_without_showing_it():
    with pytest.raises(ValueError) as caught:
        Store("https://example.supabase.co", "sb_secret_a\nb")
    assert "sb_secret_a" not in str(caught.value)
