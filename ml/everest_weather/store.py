import json
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime


class StoreError(Exception):
    pass


class Store:
    """The weather tables, through Supabase's Data API."""

    def __init__(self, url, secret_key):
        url, secret_key = url.strip(), secret_key.strip()
        # Never include the key itself in a message: job logs are public.
        if not secret_key.startswith("sb_secret_") or len(secret_key.split()) != 1:
            raise ValueError("SUPABASE_SECRET_KEY must be the single line that starts with sb_secret_")
        self._url, self._key = url.rstrip("/"), secret_key

    def _call(self, method, path, body=None, prefer="return=minimal"):
        request = urllib.request.Request(
            f"{self._url}/rest/v1/{path}", method=method,
            data=None if body is None else json.dumps(body).encode(),
            headers={"apikey": self._key, "Content-Type": "application/json", "Prefer": prefer},
        )
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                text = response.read()
        except urllib.error.HTTPError as error:
            detail = error.read().decode(errors="replace").replace(self._key, "[key]")[:300]
            # "from None" keeps the request, and the key in its headers, out of public job logs.
            raise StoreError(f"{method} {path.split('?')[0]} failed with {error.code}: {detail}") from None
        return json.loads(text) if text else None

    def create_run(self, issued_at):
        rows = self._call("POST", "forecast_runs", {"issued_at": issued_at.isoformat()}, "return=representation")
        return rows[0]["id"]

    def insert(self, table, rows, on_duplicate="error"):
        prefer = {
            "error": "return=minimal",
            "ignore": "return=minimal,resolution=ignore-duplicates",
            "replace": "return=minimal,resolution=merge-duplicates",
        }[on_duplicate]
        self._call("POST", table, [
            {k: v.isoformat() if isinstance(v, datetime) else v for k, v in row.items()} for row in rows
        ], prefer)

    def finish_run(self, run_id):
        self._call("PATCH", f"forecast_runs?id=eq.{run_id}", {"complete": True})

    def runs(self):
        """Newest first."""
        rows = self._call("GET", "forecast_runs?select=id,issued_at,complete&order=issued_at.desc")
        return [{**r, "issued_at": datetime.fromisoformat(r["issued_at"])} for r in rows]

    def delete_runs(self, ids):
        self._call("DELETE", f"forecast_runs?id=in.({','.join(ids)})")
