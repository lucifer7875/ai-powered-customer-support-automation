"""Accuracy report script (BE-015), with the Flow replaced by a fake (no LLM)."""

from pathlib import Path
from typing import Any

import pytest

from app.agents.flow import TicketFlowState
from app.agents.outputs import ClassificationResult
from app.scripts import accuracy_report
from app.scripts.samples import load_samples


def fake_flow(subject: str, body: str, customer_name: str, **kwargs: Any) -> TicketFlowState:
    """Labels every ticket BILLING / MEDIUM in 2 s; ticket 2 fails."""
    if kwargs["ticket_id"] == 2:
        return TicketFlowState(error="CLASSIFIER failed: TimeoutError", total_seconds=1.0)
    classification = ClassificationResult(
        category="BILLING",  # type: ignore[arg-type]
        priority="MEDIUM",  # type: ignore[arg-type]
        sentiment="NEUTRAL",  # type: ignore[arg-type]
        confidence=0.9,
        reasoning="test",
    )
    return TicketFlowState(classification=classification, total_seconds=2.0)


def test_report_counts_accuracy_failures_and_timing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(accuracy_report, "run_ticket_flow", fake_flow)
    samples = load_samples(4)
    billing = sum(s["expected_category"] == "BILLING" and s["id"] != 2 for s in samples)

    text = accuracy_report.build_section(accuracy_report.run_samples(samples))

    assert f"| Category accuracy | {billing}/4 " in text
    assert "| Failed runs | 1 | 0 |" in text
    assert "| Longest processing time | 2.0 s | - |" in text
    assert "| 2 |" in text and "FAILED" in text


def test_report_keeps_hand_written_sections(tmp_path: Path) -> None:
    report = tmp_path / "test-report.md"
    report.write_text(
        f"# Test report\n\nIntro\n\n{accuracy_report.START}\nold\n{accuracy_report.END}\n\n"
        "## Frontend\n\nManual checks\n",
        encoding="utf-8",
    )

    accuracy_report.write_report(report, f"{accuracy_report.START}\nnew\n{accuracy_report.END}")

    text = report.read_text(encoding="utf-8")
    assert "old" not in text
    assert "new" in text
    assert text.startswith("# Test report\n\nIntro")
    assert text.endswith("## Frontend\n\nManual checks\n")


def test_report_is_created_when_missing(tmp_path: Path) -> None:
    report = tmp_path / "docs" / "test-report.md"

    accuracy_report.write_report(report, f"{accuracy_report.START}\nx\n{accuracy_report.END}")

    assert report.read_text(encoding="utf-8").startswith("# Test report")
