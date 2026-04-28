from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from invoice_automation.api.routes import inbox, extract, post, qbo, files
from invoice_automation.api.routes import audit, archive, approvals, payments, run

# Re-export singletons from deps so callers can do:
#   from invoice_automation.api.app import get_qbo_client, get_extractor
# (routes import from deps directly to avoid the circular import)
from invoice_automation.api.deps import (  # noqa: F401
    get_qbo_client,
    get_extractor,
    get_audit_log,
    get_approval_store,
)

# ---------------------------------------------------------------------------
# Application
# ---------------------------------------------------------------------------

app = FastAPI(title="Invoice Automation API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"ok": True, "version": "0.1.0"}


app.include_router(inbox.router)
app.include_router(extract.router)
app.include_router(post.router)
app.include_router(qbo.router)
app.include_router(files.router)
app.include_router(audit.router)
app.include_router(archive.router)
app.include_router(approvals.router)
app.include_router(payments.router)
app.include_router(run.router)
