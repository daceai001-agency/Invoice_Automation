"""GET /api/file/{filename} — serve a JPG from the local samples directory."""
from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

router = APIRouter(prefix="/api")

_PROJECT_ROOT = Path(__file__).resolve().parents[4]
_IMAGES_ROOT = _PROJECT_ROOT / "samples" / "invoices"

# Cache the filename → path index after first request to avoid repeated rglob scans
_FILE_INDEX: dict[str, Path] = {}


def _resolve(filename: str) -> Path:
    if filename not in _FILE_INDEX:
        matches = list(_IMAGES_ROOT.rglob(filename))
        if not matches:
            raise HTTPException(status_code=404, detail=f"File not found: {filename}")
        _FILE_INDEX[filename] = matches[0]
    return _FILE_INDEX[filename]


@router.get("/file/{filename}")
def serve_file(filename: str):
    """Serve a Kaggle invoice JPG with a one-hour browser cache hint."""
    path = _resolve(filename)
    return FileResponse(
        path,
        media_type="image/jpeg",
        headers={"Cache-Control": "max-age=3600"},
    )
