"""Classify the 20 sample tickets and compare with the expected labels.

Run: `python -m app.scripts.classify_samples [--limit N]` (needs LLM_API_KEY).
"""

import argparse

import app.agents  # noqa: F401  (switches CrewAI telemetry off before crewai is imported)
from app.agents.crew import classify_ticket
from app.scripts.samples import load_samples, short


def main() -> None:
    """Print predicted vs expected category, priority and sentiment, then the accuracy (BE-005).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description A failed ticket is printed as an error and counted as wrong.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=None, help="Only the first N tickets")
    args = parser.parse_args()

    samples = load_samples(args.limit)
    right = {"category": 0, "priority": 0, "sentiment": 0}
    print(f"{'#':>2}  {'subject':<34} {'category':<22} {'priority':<16} {'sentiment':<18} conf")
    for sample in samples:
        try:
            result = classify_ticket(sample["subject"], sample["body"])
        except Exception as error:  # noqa: BLE001  (report and go on with the next ticket)
            subject = short(sample["subject"], 34)
            print(f"{sample['id']:>2}  {subject:<34} ERROR {type(error).__name__}")
            continue
        cells = []
        for field in ("category", "priority", "sentiment"):
            predicted = str(getattr(result, field))
            expected = sample[f"expected_{field}"]
            ok = predicted == expected
            right[field] += ok
            cells.append(f"{predicted}{'' if ok else ' (' + expected + ')'}")
        print(
            f"{sample['id']:>2}  {short(sample['subject'], 34):<34} {cells[0]:<22} {cells[1]:<16} "
            f"{cells[2]:<18} {result.confidence:.2f}"
        )
    total = len(samples)
    print()
    for field, count in right.items():
        print(f"{field} accuracy: {count}/{total} ({count / total:.0%})")


if __name__ == "__main__":
    main()
