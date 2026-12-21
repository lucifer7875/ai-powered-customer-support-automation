"""The three agents of the pipeline, each run as a one-task crew (BE-005, BE-007).

Prompts live in `config/agents.yaml` and `config/tasks.yaml`. Every function takes an optional
`llm`, so tests can pass a fake one instead of calling a real provider.
"""

import logging
import re
from functools import cache
from pathlib import Path
from typing import Any

import yaml
from crewai import Agent, Crew, Task
from crewai.crews.crew_output import CrewOutput
from crewai.llms.base_llm import BaseLLM
from pydantic import BaseModel

from app.agents.llm import build_llm
from app.agents.outputs import ClassificationResult, DraftReply, FoundArticle, KBSearchResult
from app.agents.tools import KBSearchTool
from app.core.config import settings
from app.models.enums import TicketCategory
from app.schemas.kb import KbSearchHit

logger = logging.getLogger(__name__)

CONFIG_DIR = Path(__file__).resolve().parent / "config"
# Any spelling of the closing tag (`</ticket>`, `</ TICKET >`), see `_as_data`.
TICKET_END_TAG = re.compile(r"<\s*/\s*ticket\s*>", re.IGNORECASE)


class AgentOutputError(RuntimeError):
    """The LLM answer did not fit the expected output model."""


@cache
def _load_config(file_name: str) -> dict[str, dict[str, str]]:
    return yaml.safe_load((CONFIG_DIR / file_name).read_text(encoding="utf-8"))


def _as_data(text: str) -> str:
    # The ticket goes between <ticket> tags; a customer must not be able to close the tag early.
    return TICKET_END_TAG.sub("", text)


def _one_line(text: str) -> str:
    # The customer name sits outside the <ticket> tags, so it may not add new prompt lines.
    return " ".join(text.split())


def _fill(template: str, values: dict[str, str]) -> str:
    """Put the values into the `[name]` placeholders of a prompt template.

    Done here (not by CrewAI's `{name}` inputs), so braces inside ticket text are plain data.
    """
    for name, value in values.items():
        template = template.replace(f"[{name}]", value)
    return template


def _run_task(
    agent_key: str,
    task_key: str,
    values: dict[str, str],
    output_model: type[BaseModel],
    llm: BaseLLM,
    tools: list[Any] | None = None,
) -> Any:
    """Run one agent on one task and return its validated output model."""
    agent_config = _load_config("agents.yaml")[agent_key]
    task_config = _load_config("tasks.yaml")[task_key]
    agent = Agent(
        role=agent_config["role"],
        goal=agent_config["goal"],
        backstory=agent_config["backstory"],
        llm=llm,
        tools=tools or [],
        allow_delegation=False,
        verbose=False,
    )
    task = Task(
        description=_fill(task_config["description"], values),
        expected_output=task_config["expected_output"],
        agent=agent,
        output_pydantic=output_model,
    )
    result = Crew(agents=[agent], tasks=[task], verbose=False).kickoff()
    # kickoff() returns a streaming output only when streaming is switched on (it is not here).
    output = result.pydantic if isinstance(result, CrewOutput) else None
    if not isinstance(output, output_model):
        raise AgentOutputError(f"{agent_key} returned no valid {output_model.__name__}")
    return output


def classify_ticket(subject: str, body: str, llm: BaseLLM | None = None) -> ClassificationResult:
    """Label a ticket with category, priority, sentiment and confidence (BE-005).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Ticket text is passed as delimited data. Raises AgentOutputError on bad output.
    """
    values = {"subject": _as_data(subject), "body": _as_data(body)}
    return _run_task(
        "classifier", "classify_ticket", values, ClassificationResult, llm or build_llm()
    )


def search_articles(
    subject: str,
    body: str,
    category: TicketCategory,
    llm: BaseLLM | None = None,
    tool: KBSearchTool | None = None,
) -> tuple[list[FoundArticle], list[KbSearchHit]]:
    """KB Searcher: pick the articles that answer the ticket (BE-007).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Returns (picked articles, full search hits for them). Articles the tool never
    returned are dropped, so the agent cannot make up an article. The category only biases the
    search (a billing ticket may still need an account article).
    """
    search_tool = tool or KBSearchTool()
    values = {
        "subject": _as_data(subject),
        "body": _as_data(body),
        "category": str(category),
        "top_k": str(settings.kb_top_k),
    }
    result: KBSearchResult = _run_task(
        "kb_searcher", "search_kb", values, KBSearchResult, llm or build_llm(), [search_tool]
    )
    picked: list[FoundArticle] = []
    for article in result.articles[: settings.kb_top_k]:
        if article.id in search_tool.found and article.id not in [a.id for a in picked]:
            picked.append(article)
        else:
            logger.warning("KB searcher listed article %s the search did not return", article.id)
    hits = [search_tool.found[article.id] for article in picked]
    return picked, hits


def _articles_text(hits: list[KbSearchHit]) -> str:
    if not hits:
        return "(no articles found)"
    parts = []
    for hit in hits:
        parts.append(f"<article id={hit.id}>\nTitle: {hit.title}\n{hit.content}\n</article>")
    return "\n\n".join(parts)


def write_reply(
    subject: str,
    body: str,
    customer_name: str,
    hits: list[KbSearchHit],
    llm: BaseLLM | None = None,
) -> DraftReply:
    """Reply Writer: a polite draft grounded only in the given articles (BE-007).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Cited ids that are not in `hits` are removed. A draft that cites nothing is
    never marked grounded, so "every draft has a valid source or grounded=false" always holds.
    """
    values = {
        "subject": _as_data(subject),
        "body": _as_data(body),
        "customer_name": _one_line(customer_name)[:100] or "there",
        "articles": _articles_text(hits),
    }
    draft: DraftReply = _run_task(
        "reply_writer", "write_reply", values, DraftReply, llm or build_llm()
    )
    return check_sources(draft, [hit.id for hit in hits])


def check_sources(draft: DraftReply, allowed_ids: list[int]) -> DraftReply:
    """Keep only cited ids the searcher returned; no valid source means not grounded."""
    valid_ids = []
    for article_id in draft.source_article_ids:
        if article_id in allowed_ids and article_id not in valid_ids:
            valid_ids.append(article_id)
        else:
            logger.warning("Reply writer cited article %s that was not searched", article_id)
    grounded = draft.grounded and len(valid_ids) > 0
    return draft.model_copy(update={"source_article_ids": valid_ids, "grounded": grounded})
