#!/usr/bin/env python3
# /// script
# requires-python = ">=3.12"
# dependencies = ["requests", "python-dotenv", "pydantic", "pydantic-settings"]
# ///
"""One-time OAuth authorize: run, complete consent in browser, tokens saved to .qbo_tokens.json"""

from __future__ import annotations
import http.server, secrets, socketserver, sys, threading, urllib.parse, webbrowser
from pathlib import Path
import requests

# Local import — works when run from project root with `uv run python scripts/authorize.py`
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from invoice_automation.config import QBOConfig, AUTH_URL, TOKEN_URL, SCOPE
from invoice_automation.tokens import TokenBundle, FileTokenStorage
from invoice_automation.qbo_client import QBOClient

CALLBACK_PORT = 8000
TOKEN_PATH = Path(".qbo_tokens.json")
_received: dict = {}
_event = threading.Event()

class _Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/callback":
            self.send_response(404); self.end_headers(); return
        _received.update({k: v[0] for k, v in urllib.parse.parse_qs(parsed.query).items()})
        self.send_response(200)
        self.send_header("Content-Type", "text/html"); self.end_headers()
        self.wfile.write(b"<h1>Authorized.</h1><p>Close this tab.</p>")
        _event.set()
    def log_message(self, *a): pass

class _Reusable(socketserver.TCPServer):
    allow_reuse_address = True

def main() -> int:
    config = QBOConfig()
    state = secrets.token_urlsafe(16)
    auth_url = f"{AUTH_URL}?" + urllib.parse.urlencode({
        "client_id": config.client_id, "response_type": "code", "scope": SCOPE,
        "redirect_uri": config.redirect_uri, "state": state,
    })
    server = _Reusable(("localhost", CALLBACK_PORT), _Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    print(f"Opening browser for OAuth consent...\n  {auth_url}\n")
    webbrowser.open(auth_url)
    if not _event.wait(timeout=300):
        print("ERROR: callback timeout"); return 1
    server.shutdown()

    if _received.get("state") != state:
        print(f"ERROR: state mismatch"); return 1
    code = _received.get("code")
    if not code:
        print(f"ERROR: no code: {_received}"); return 1

    realm_id = _received.get("realmId") or config.realm_id

    resp = requests.post(
        TOKEN_URL,
        data={"grant_type": "authorization_code", "code": code, "redirect_uri": config.redirect_uri},
        auth=(config.client_id, config.client_secret.get_secret_value()),
        headers={"Accept": "application/json"}, timeout=30,
    )
    if resp.status_code != 200:
        print(f"ERROR token exchange {resp.status_code}: {resp.text}"); return 1

    bundle = TokenBundle.from_token_response(resp.json(), realm_id=realm_id)
    storage = FileTokenStorage(TOKEN_PATH)
    storage.save(bundle)
    print(f"OK: tokens saved to {TOKEN_PATH} (mode 600)")

    # Quick verification: read company info via the new client
    info = QBOClient(config, storage).get_company_info()
    print(f"Connected to: {info.company_name} (realm {bundle.realm_id})")
    return 0

if __name__ == "__main__":
    sys.exit(main())
