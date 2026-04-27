"""GET /api/archive — serve the archive tree and individual PDFs."""
from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from invoice_automation.filing import list_archive

router = APIRouter(prefix="/api")

_PROJECT_ROOT = Path(__file__).resolve().parents[4]
_ARCHIVE_ROOT = _PROJECT_ROOT / "archive"


@router.get("/archive")
def get_archive_tree():
    """Return the nested archive tree."""
    return list_archive(_ARCHIVE_ROOT)


@router.get("/archive/file/{path:path}")
def serve_archive_file(path: str):
    """Serve an archived PDF. Validates path is inside archive/."""
    # Resolve the requested path relative to archive root
    archive_resolved = _ARCHIVE_ROOT.resolve()
    requested = (_ARCHIVE_ROOT / path).resolve()

    # Security: ensure the resolved path is inside the archive directory
    try:
        requested.relative_to(archive_resolved)
    except ValueError:
        raise HTTPException(status_code=403, detail="Path traversal not allowed")

    if not requested.exists():
        raise HTTPException(status_code=404, detail=f"File not found: {path}")

    if not requested.is_file():
        raise HTTPException(status_code=400, detail="Path is not a file")

    return FileResponse(
        requested,
        media_type="application/pdf",
        headers={"Content-Disposition": f"inline; filename={requested.name}"},
    )
