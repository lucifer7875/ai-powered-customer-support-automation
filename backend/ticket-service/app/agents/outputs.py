"""Structured outputs of the agents. CrewAI makes the LLM return JSON that fits these models."""

from pydantic import BaseModel, Field

from app.models.enums import Sentiment, TicketCategory, TicketPriority


class ClassificationResult(BaseModel):
    """Output of the Classifier (BE-005)."""

    category: TicketCategory
    priority: TicketPriority
    sentiment: Sentiment
    confidence: float = Field(ge=0, le=1, description="0 = pure guess, 1 = certain")
    reasoning: str = Field(max_length=2000, description="One or two sentences")


class FoundArticle(BaseModel):
    """One article picked by the KB Searcher."""

    id: int
    title: str
    score: float = Field(description="Similarity score from the search tool")
    reason: str = Field(default="", max_length=1000, description="Why the article helps")


class KBSearchResult(BaseModel):
    """Output of the KB Searcher (BE-007)."""

    articles: list[FoundArticle] = Field(default_factory=list)


class DraftReply(BaseModel):
    """Output of the Reply Writer (BE-007)."""

    body: str = Field(min_length=1, max_length=5000)
    source_article_ids: list[int] = Field(default_factory=list)
    grounded: bool
