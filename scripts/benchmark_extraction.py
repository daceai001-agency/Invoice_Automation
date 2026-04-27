#!/usr/bin/env python3
"""Benchmark OpenAIExtractor against Kaggle ground-truth labels.

Runs extraction on the first N invoices in the Kaggle dataset, compares each
extracted field to the ground-truth JSON, and reports per-field accuracy.

Usage: uv run python scripts/benchmark_extraction.py [N]
       (N defaults to 20)
"""
from __future__ import annotations
import json
import sys
import time
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from invoice_automation.openai_config import OpenAIConfig
from invoice_automation.extraction import OpenAIExtractor
from invoice_automation.dataset import load_first_n

CSV_PATH = ROOT / "samples/invoices/batch_1/batch_1/batch1_1.csv"
SEARCH_ROOT = ROOT / "samples/invoices/batch_1/batch_1"
RESULTS_PATH = ROOT / "scripts/benchmark_results.json"

# Cost per 1M tokens for gpt-4o-mini (as of late 2025)
COST_INPUT_PER_M = 0.15  # USD
COST_OUTPUT_PER_M = 0.60  # USD


def _amount_close(a: Decimal, b: Decimal, *, tolerance: Decimal = Decimal("0.01")) -> bool:
    return abs(a - b) <= tolerance


def main() -> int:
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 20
    if not CSV_PATH.exists():
        print(f"ERROR: {CSV_PATH} not found")
        return 1

    invoices = load_first_n(CSV_PATH, n=n)
    if not invoices:
        print("ERROR: no invoices loaded from CSV")
        return 1
    print(f"Loaded {len(invoices)} ground-truth invoices.\n")

    extractor = OpenAIExtractor(OpenAIConfig())

    results: list[dict] = []
    matches = {"vendor_name": 0, "invoice_number": 0, "invoice_date": 0, "total_amount": 0}
    total_input_tokens = 0
    total_output_tokens = 0
    total_time = 0.0
    errors: list[str] = []

    for idx, gt in enumerate(invoices, 1):
        print(f"[{idx}/{len(invoices)}] {gt.filename}", end=" ", flush=True)
        try:
            jpg_path = gt.resolve_jpg_path(SEARCH_ROOT)
            image_bytes = jpg_path.read_bytes()
            t0 = time.time()
            predicted = extractor.extract(image_bytes, image_format="image/jpeg")
            elapsed = time.time() - t0
            total_time += elapsed

            row = {
                "filename": gt.filename,
                "ground_truth": {
                    "vendor_name": gt.seller_name,
                    "invoice_number": gt.invoice_number,
                    "invoice_date": gt.invoice_date.isoformat(),
                    "total_amount": str(gt.total_amount),
                },
                "predicted": {
                    "vendor_name": predicted.vendor_name,
                    "invoice_number": predicted.invoice_number,
                    "invoice_date": predicted.invoice_date.isoformat(),
                    "total_amount": str(predicted.total_amount),
                },
                "elapsed_seconds": round(elapsed, 2),
            }

            # Field-by-field accuracy
            row["match"] = {
                "vendor_name": gt.seller_name.strip().lower() == (predicted.vendor_name or "").strip().lower(),
                "invoice_number": (gt.invoice_number or "").strip() == (predicted.invoice_number or "").strip(),
                "invoice_date": gt.invoice_date == predicted.invoice_date,
                "total_amount": _amount_close(gt.total_amount, predicted.total_amount),
            }
            for k, v in row["match"].items():
                if v:
                    matches[k] += 1

            results.append(row)
            print(f"OK ({elapsed:.1f}s) — {sum(row['match'].values())}/4 fields match")
        except Exception as e:
            errors.append(f"{gt.filename}: {e!r}")
            print(f"ERROR: {e!r}")

    n_ok = len(results)
    summary = {
        "n_attempted": len(invoices),
        "n_succeeded": n_ok,
        "n_errors": len(errors),
        "errors": errors,
        "field_accuracy": {k: f"{v}/{n_ok} ({v/n_ok*100:.1f}%)" if n_ok else "0/0"
                           for k, v in matches.items()},
        "avg_seconds_per_invoice": round(total_time / n_ok, 2) if n_ok else 0,
        "model": OpenAIConfig().extraction_model,
    }

    print("\n" + "=" * 60)
    print("BENCHMARK SUMMARY")
    print("=" * 60)
    for k, v in summary.items():
        if k == "errors":
            continue
        print(f"  {k}: {v}")
    if errors:
        print(f"\n  Errors ({len(errors)}):")
        for e in errors[:5]:
            print(f"    - {e}")

    # Save full results
    output = {"summary": summary, "rows": results}
    RESULTS_PATH.write_text(json.dumps(output, indent=2, default=str))
    print(f"\nFull results saved to: {RESULTS_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
