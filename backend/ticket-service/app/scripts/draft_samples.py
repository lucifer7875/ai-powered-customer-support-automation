"""Run the KB Searcher and the Reply Writer on sample tickets and print the drafts (BE-007).

Run: `python -m app.scripts.draft_samples [--limit 5]` (needs LLM_API_KEY, VOYAGE_API_KEY and a
seeded knowledge base). Uses the expected category, so it tests these two agents on their own.
"""

import argparse

import app.agents  # noqa: F401  (switches CrewAI telemetry off before crewai is imported)
from app.agents.crew import search_articles, write_reply
from app.models.enums import TicketCategory
from app.scripts.samples import load_samples


def main() -> None:
    """Print each draft with the titles of the articles it cites.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Default: the first 5 sample tickets.
    """
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=5, help="How many tickets (default 5)")
    args = parser.parse_args()

    for sample in load_samples(args.limit):
        print(f"=== #{sample['id']} {sample['subject']}")
        try:
            category = TicketCategory(sample["expected_category"])
            articles, hits = search_articles(sample["subject"], sample["body"], category)
            draft = write_reply(sample["subject"], sample["body"], sample["customer_name"], hits)
        except Exception as error:  # noqa: BLE001  (report and go on with the next ticket)
            print(f"ERROR {type(error).__name__}\n")
            continue
        titles = {hit.id: hit.title for hit in hits}
        print("Found:", ", ".join(f"{a.title} ({a.score:.2f})" for a in articles) or "nothing")
        print(f"Grounded: {draft.grounded}")
        print("Sources:", ", ".join(titles[i] for i in draft.source_article_ids) or "none")
        print(draft.body, "\n")


if __name__ == "__main__":
    main()
