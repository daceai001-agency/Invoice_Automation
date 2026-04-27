from __future__ import annotations
import hashlib
import re
from datetime import date
from pathlib import Path

ARCHIVE_ROOT = Path("archive")


def _sanitize(name: str) -> str:
    """Make a string safe for use as a filename component."""
    s = re.sub(r'[<>:"/\\|?*]+', "_", name).strip()
    return s or "unknown"


def file_invoice(
    *,
    pdf_bytes: bytes,
    vendor_name: str,
    invoice_number: str,
    invoice_date: date,
    archive_root: Path = ARCHIVE_ROOT,
) -> tuple[Path, str]:
    """Write the PDF to archive/{YYYY}/{MM}/{vendor}/{invoice_no}.pdf.

    Returns (path_relative_to_repo_root, sha1_fingerprint_short).
    Idempotent: if file already exists with same content, returns existing path.
    """
    year = invoice_date.strftime("%Y")
    month = invoice_date.strftime("%m")
    vendor = _sanitize(vendor_name)
    invoice = _sanitize(invoice_number)
    target_dir = archive_root / year / month / vendor
    target_dir.mkdir(parents=True, exist_ok=True)
    target = target_dir / f"{invoice}.pdf"
    target.write_bytes(pdf_bytes)
    sha1 = hashlib.sha1(pdf_bytes).hexdigest()[:12]
    return target, sha1


def list_archive(archive_root: Path = ARCHIVE_ROOT) -> dict:
    """Return a nested dict representing the archive tree.

    Shape:
    {
        "2026": {
            "04": {
                "Scott-Howard": [
                    {
                        "invoice_number": "37451664",
                        "filename": "37451664.pdf",
                        "size": 180781,
                        "sha1": "abc...",
                        "path": "archive/2026/04/Scott-Howard/37451664.pdf",
                    },
                    ...
                ],
                ...
            },
            ...
        },
        ...
    }
    """
    out: dict = {}
    if not archive_root.exists():
        return out
    for year_dir in sorted(archive_root.iterdir()):
        if not year_dir.is_dir():
            continue
        year_node = out.setdefault(year_dir.name, {})
        for month_dir in sorted(year_dir.iterdir()):
            if not month_dir.is_dir():
                continue
            month_node = year_node.setdefault(month_dir.name, {})
            for vendor_dir in sorted(month_dir.iterdir()):
                if not vendor_dir.is_dir():
                    continue
                files = []
                for pdf in sorted(vendor_dir.glob("*.pdf")):
                    data = pdf.read_bytes()
                    files.append(
                        {
                            "invoice_number": pdf.stem,
                            "filename": pdf.name,
                            "size": len(data),
                            "sha1": hashlib.sha1(data).hexdigest()[:12],
                            "path": (
                                str(pdf.relative_to(archive_root.parent))
                                if archive_root.parent != Path()
                                else str(pdf)
                            ),
                        }
                    )
                month_node[vendor_dir.name] = files
    return out
