"""Shared helper for the sample scripts: loads data/sample_tickets.json (made-up test tickets)."""

import json
from pathlib import Path
from typing import Any

SAMPLES_FILE = Path(__file__).resolve().parents[2] / "data" / "sample_tickets.json"


def load_samples(limit: int | None = None) -> list[dict[str, Any]]:
    samples = json.loads(SAMPLES_FILE.read_text(encoding="utf-8"))
    return samples[:limit] if limit else samples


def short(text: str, width: int) -> str:
    # Cut long text for one table row.
    return text if len(text) <= width else text[: width - 3] + "..."
