"""KBSearchTool: compact JSON for the agent, and it remembers every hit (BE-006)."""

import json

import app.agents  # noqa: F401  (telemetry off before crewai is imported)
from app.agents.tools import PREVIEW_CHARS, KBSearchTool
from app.models.enums import TicketCategory
from app.schemas.kb import KbSearchHit


def test_tool_returns_compact_json_and_records_hits() -> None:
    hit = KbSearchHit(
        id=3, title="Refunds", content="x" * 2000, category=TicketCategory.BILLING, score=0.8
    )
    calls: list[tuple[str, int]] = []

    def search(query: str, top_k: int) -> list[KbSearchHit]:
        calls.append((query, top_k))
        return [hit]

    tool = KBSearchTool(search_fn=search)

    rows = json.loads(tool.run(query="refund please", top_k=2))

    assert calls == [("refund please", 2)]
    assert rows == [
        {
            "id": 3,
            "title": "Refunds",
            "category": "BILLING",
            "score": 0.8,
            "preview": "x" * PREVIEW_CHARS,
        }
    ]
    assert tool.found == {3: hit}
