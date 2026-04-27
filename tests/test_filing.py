"""Tests for the filing module."""
from __future__ import annotations

import hashlib
from datetime import date
from pathlib import Path

import pytest

from invoice_automation.filing import file_invoice, list_archive, _sanitize


# ---------------------------------------------------------------------------
# _sanitize
# ---------------------------------------------------------------------------

def test_sanitize_removes_bad_chars():
    assert _sanitize('Acme/Corp') == 'Acme_Corp'
    assert _sanitize('a:b*c?d') == 'a_b_c_d'


def test_sanitize_empty_becomes_unknown():
    assert _sanitize('') == 'unknown'
    assert _sanitize('   ') == 'unknown'


# ---------------------------------------------------------------------------
# file_invoice
# ---------------------------------------------------------------------------

@pytest.fixture()
def archive_root(tmp_path: Path) -> Path:
    return tmp_path / "archive"


def _make_pdf(content: str = "hello pdf") -> bytes:
    return content.encode()


def test_file_invoice_creates_correct_path(archive_root: Path):
    pdf = _make_pdf()
    path, sha1 = file_invoice(
        pdf_bytes=pdf,
        vendor_name="Acme Corp",
        invoice_number="INV-001",
        invoice_date=date(2026, 4, 15),
        archive_root=archive_root,
    )
    expected = archive_root / "2026" / "04" / "Acme Corp" / "INV-001.pdf"
    assert path == expected
    assert expected.exists()
    assert expected.read_bytes() == pdf


def test_file_invoice_returns_correct_sha1(archive_root: Path):
    pdf = _make_pdf("unique content")
    _, sha1 = file_invoice(
        pdf_bytes=pdf,
        vendor_name="Vendor",
        invoice_number="42",
        invoice_date=date(2026, 4, 1),
        archive_root=archive_root,
    )
    expected_sha1 = hashlib.sha1(pdf).hexdigest()[:12]
    assert sha1 == expected_sha1


def test_file_invoice_idempotent(archive_root: Path):
    """Filing the same content twice returns the same path without error."""
    pdf = _make_pdf("same content")
    path1, sha1_1 = file_invoice(
        pdf_bytes=pdf,
        vendor_name="Vendor",
        invoice_number="99",
        invoice_date=date(2026, 1, 15),
        archive_root=archive_root,
    )
    path2, sha1_2 = file_invoice(
        pdf_bytes=pdf,
        vendor_name="Vendor",
        invoice_number="99",
        invoice_date=date(2026, 1, 15),
        archive_root=archive_root,
    )
    assert path1 == path2
    assert sha1_1 == sha1_2
    # Only one file on disk
    assert len(list(archive_root.rglob("*.pdf"))) == 1


def test_file_invoice_sanitizes_names(archive_root: Path):
    pdf = _make_pdf()
    path, _ = file_invoice(
        pdf_bytes=pdf,
        vendor_name='Bad/Name:Co',
        invoice_number='INV/001',
        invoice_date=date(2026, 3, 10),
        archive_root=archive_root,
    )
    # Path should not contain raw slashes in vendor/invoice parts
    assert 'Bad_Name_Co' in str(path)
    assert 'INV_001.pdf' in str(path)


def test_file_invoice_year_month_dirs(archive_root: Path):
    pdf = _make_pdf()
    path, _ = file_invoice(
        pdf_bytes=pdf,
        vendor_name="V",
        invoice_number="X",
        invoice_date=date(2025, 12, 31),
        archive_root=archive_root,
    )
    assert path.parts[-4] == "2025"
    assert path.parts[-3] == "12"


# ---------------------------------------------------------------------------
# list_archive
# ---------------------------------------------------------------------------

def test_list_archive_empty(tmp_path: Path):
    root = tmp_path / "archive"
    assert list_archive(root) == {}


def test_list_archive_nested(archive_root: Path):
    pdf = _make_pdf("pdf bytes")
    file_invoice(
        pdf_bytes=pdf,
        vendor_name="Scott-Howard",
        invoice_number="37451664",
        invoice_date=date(2026, 4, 20),
        archive_root=archive_root,
    )
    tree = list_archive(archive_root)
    assert "2026" in tree
    assert "04" in tree["2026"]
    assert "Scott-Howard" in tree["2026"]["04"]
    files = tree["2026"]["04"]["Scott-Howard"]
    assert len(files) == 1
    f = files[0]
    assert f["invoice_number"] == "37451664"
    assert f["filename"] == "37451664.pdf"
    assert f["size"] == len(pdf)
    assert f["sha1"] == hashlib.sha1(pdf).hexdigest()[:12]
    assert "37451664.pdf" in f["path"]


def test_list_archive_multiple_vendors(archive_root: Path):
    pdf_a = _make_pdf("vendor a")
    pdf_b = _make_pdf("vendor b")
    d = date(2026, 4, 20)
    file_invoice(pdf_bytes=pdf_a, vendor_name="Alpha", invoice_number="A1", invoice_date=d, archive_root=archive_root)
    file_invoice(pdf_bytes=pdf_b, vendor_name="Beta", invoice_number="B1", invoice_date=d, archive_root=archive_root)
    tree = list_archive(archive_root)
    assert "Alpha" in tree["2026"]["04"]
    assert "Beta" in tree["2026"]["04"]
