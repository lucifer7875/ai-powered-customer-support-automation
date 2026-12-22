"""Run the full AI pipeline on the 20 labelled sample tickets and write the accuracy report.

Run: `python -m app.scripts.accuracy_report [--limit N] [--output PATH]` (needs LLM_API_KEY,
VOYAGE_API_KEY and a seeded knowledge base). Writes the part of `docs/test-report.md` between the
`accuracy:start` / `accuracy:end` markers, so hand-written sections of the report are kept.
"""

import argparse
import statistics
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import app.agents  # noqa: F401  (switches CrewAI telemetry off before crewai is imported)
from app.agents.flow import TicketFlowState, run_ticket_flow
from app.core.config import settings
from app.models.enums import TicketCategory
from app.scripts.samples import load_samples, short

REPORT_FILE = Path(__file__).resolve().parents[4] / "docs" / "test-report.md"
START = "<!-- accuracy:start -->"
END = "<!-- accuracy:end -->"
NO_LABEL = "-"  # the run gave no classification (failed or unreadable)
CATEGORIES = [category.value for category in TicketCategory]


@dataclass
class Result:
    """One sample ticket: what was expected and what the pipeline did."""

    sample: dict[str, Any]
    category: str
    priority: str
    route: str
    seconds: float


def route_of(state: TicketFlowState) -> str:
    if state.error:
        return "FAILED"
    if state.escalated:
        return f"ESCALATED ({state.escalation_reason})"
    return "DRAFTED"


def run_samples(samples: list[dict[str, Any]]) -> list[Result]:
    """Run the Flow on every sample and print one line each, so a long run shows progress."""
    results = []
    for sample in samples:
        state = run_ticket_flow(
            sample["subject"], sample["body"], sample["customer_name"], ticket_id=sample["id"]
        )
        classification = state.classification
        result = Result(
            sample=sample,
            category=str(classification.category) if classification else NO_LABEL,
            priority=str(classification.priority) if classification else NO_LABEL,
            route=route_of(state),
            seconds=state.total_seconds,
        )
        print(f"{sample['id']:>2} {short(sample['subject'], 40):<40} {result.route}")
        results.append(result)
    return results


def percent(right: int, total: int) -> str:
    return f"{right}/{total} ({right / total:.0%})" if total else "0/0"


def summary_lines(results: list[Result]) -> list[str]:
    """Accuracy, escalations, failures and timing as a small table."""
    total = len(results)
    category_right = sum(r.category == r.sample["expected_category"] for r in results)
    priority_right = sum(r.priority == r.sample["expected_priority"] for r in results)
    escalated = sum(r.route.startswith("ESCALATED") for r in results)
    failed = sum(r.route == "FAILED" for r in results)
    seconds = [r.seconds for r in results] or [0.0]
    category_ok = total and category_right / total >= 0.8
    average_ok = statistics.mean(seconds) < 60
    return [
        "| Measure | Result | Target |",
        "| --- | --- | --- |",
        f"| Category accuracy | {percent(category_right, total)} | >= 80% "
        f"{'met' if category_ok else 'NOT met'} |",
        f"| Priority accuracy | {percent(priority_right, total)} | - |",
        f"| Escalated to a human | {escalated} | - |",
        f"| Failed runs | {failed} | 0 |",
        f"| Average processing time | {statistics.mean(seconds):.1f} s | < 60 s "
        f"{'met' if average_ok else 'NOT met'} |",
        f"| Longest processing time | {max(seconds):.1f} s | - |",
    ]


def confusion_lines(results: list[Result]) -> list[str]:
    """Rows: expected category; columns: predicted category (`-` = no classification)."""
    columns = [*CATEGORIES, NO_LABEL]
    lines = [
        "| Expected \\ predicted | " + " | ".join(columns) + " |",
        "| --- |" + " --- |" * len(columns),
    ]
    for expected in CATEGORIES:
        counts = [
            sum(r.sample["expected_category"] == expected and r.category == c for r in results)
            for c in columns
        ]
        lines.append(f"| {expected} | " + " | ".join(str(count) for count in counts) + " |")
    return lines


def ticket_lines(results: list[Result]) -> list[str]:
    lines = [
        "| # | Subject | Category (expected) | Priority (expected) | Route | Seconds |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for r in results:
        sample = r.sample
        lines.append(
            f"| {sample['id']} | {short(sample['subject'], 40)} | {r.category} "
            f"({sample['expected_category']}) | {r.priority} ({sample['expected_priority']}) | "
            f"{r.route} | {r.seconds:.1f} |"
        )
    return lines


def build_section(results: list[Result]) -> str:
    """The generated part of the report, markers included."""
    run_at = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    parts = [
        START,
        f"Generated by `python -m app.scripts.accuracy_report` on {run_at}, model "
        f"`{settings.llm_model}`, {len(results)} labelled tickets "
        f"(`backend/ticket-service/data/sample_tickets.json`).",
        "",
        "### Summary",
        "",
        *summary_lines(results),
        "",
        "### Category confusion table",
        "",
        *confusion_lines(results),
        "",
        "### Per ticket",
        "",
        *ticket_lines(results),
        END,
    ]
    return "\n".join(parts)


def write_report(path: Path, section: str) -> None:
    """Replace the generated section of the report, or start a new report with it."""
    if path.exists() and START in path.read_text(encoding="utf-8"):
        text = path.read_text(encoding="utf-8")
        before = text.split(START)[0]
        after = text.split(END, 1)[1] if END in text else ""
        path.write_text(before + section + after, encoding="utf-8")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(f"# Test report\n\n## Classification accuracy\n\n{section}\n", encoding="utf-8")


def main() -> None:
    """Run the samples, print the summary and write the report (BE-015).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-22
    @updated 2026-12-22
    @description A failed or unreadable classification counts as wrong. Exit code is 0 even when
    a target is missed: the report says so, and the gap is documented by hand.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=None, help="Only the first N tickets")
    parser.add_argument("--output", type=Path, default=REPORT_FILE, help="Report file")
    args = parser.parse_args()

    results = run_samples(load_samples(args.limit))
    print()
    print("\n".join(summary_lines(results)))
    write_report(args.output, build_section(results))
    print(f"\nWrote {args.output}")


if __name__ == "__main__":
    main()
