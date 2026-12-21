"""Run the full TicketFlow on the sample tickets (BE-008).

Run: `python -m app.scripts.run_flow_samples [--limit N] [--show-drafts]` (needs LLM_API_KEY,
VOYAGE_API_KEY and a seeded knowledge base).
"""

import argparse

import app.agents  # noqa: F401  (switches CrewAI telemetry off before crewai is imported)
from app.agents.flow import run_ticket_flow
from app.scripts.samples import load_samples, short


def main() -> None:
    """Print category, priority, route, draft length and duration per ticket, then a summary.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Route is DRAFT, ESCALATE (with the reason) or FAILED.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=None, help="Only the first N tickets")
    parser.add_argument("--show-drafts", action="store_true", help="Print every draft")
    args = parser.parse_args()

    samples = load_samples(args.limit)
    durations: list[float] = []
    routes = {"DRAFT": 0, "ESCALATE": 0, "FAILED": 0}
    category_right = 0
    print(f"{'#':>2}  {'subject':<34} {'category':<10} {'priority':<8} {'route':<30} draft  secs")
    for sample in samples:
        state = run_ticket_flow(
            sample["subject"], sample["body"], sample["customer_name"], ticket_id=sample["id"]
        )
        durations.append(state.total_seconds)
        classification = state.classification
        if state.error:
            route = "FAILED"
        elif state.escalated:
            route = "ESCALATE"
        else:
            route = "DRAFT"
        routes[route] += 1
        route_text = f"{route} {state.escalation_reason or state.error or ''}".strip()
        category = str(classification.category) if classification else "-"
        priority = str(classification.priority) if classification else "-"
        category_right += category == sample["expected_category"]
        draft_length = len(state.draft.body) if state.draft else 0
        print(
            f"{sample['id']:>2}  {short(sample['subject'], 34):<34} {category:<10} {priority:<8} "
            f"{short(route_text, 30):<30} {draft_length:>5}  {state.total_seconds:>5.1f}"
        )
        if args.show_drafts and state.draft:
            print(f"    grounded={state.draft.grounded} sources={state.draft.source_article_ids}")
            print("    " + state.draft.body.replace("\n", "\n    "))

    total = len(samples)
    print()
    print(f"Routes: {routes}")
    print(f"Category accuracy: {category_right}/{total} ({category_right / total:.0%})")
    print(f"Average duration: {sum(durations) / total:.1f}s, slowest: {max(durations):.1f}s")


if __name__ == "__main__":
    main()
