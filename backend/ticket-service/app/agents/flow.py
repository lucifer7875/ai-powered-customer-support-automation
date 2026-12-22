"""The ticket pipeline as one CrewAI Flow: classify, route, then draft or escalate (BE-008)."""

import logging
import time
from collections.abc import Callable
from typing import Any

from crewai.flow.flow import Flow, listen, router, start
from pydantic import BaseModel, Field, ValidationError

from app.agents.crew import AgentOutputError, classify_ticket, search_articles, write_reply
from app.agents.outputs import ClassificationResult, DraftReply, FoundArticle
from app.agents.retry import call_with_retries
from app.core.config import settings
from app.models.enums import AgentName, StepState, TicketPriority
from app.schemas.kb import KbSearchHit

logger = logging.getLogger(__name__)

# on_step(agent, state, output): output is a JSON-ready dict for DONE, {"error": ...} for FAILED,
# and None for RUNNING / SKIPPED. BE-009 uses it to save each agent step.
OnStep = Callable[[AgentName, StepState, dict[str, Any] | None], None]

ROUTE_ESCALATE = "escalate"
ROUTE_DRAFT = "draft"
ROUTE_FAILED = "failed"

# Escalation reasons that are not about the classification itself (BE-014).
UNREADABLE_CLASSIFICATION = "Classifier answer could not be read"
NOT_GROUNDED = "Draft not grounded in the knowledge base"


class TicketFlowState(BaseModel):
    """Everything the Flow knows about one ticket run."""

    ticket_id: int | None = None
    subject: str = ""
    body: str = ""
    customer_name: str = ""
    classification: ClassificationResult | None = None
    articles: list[FoundArticle] = Field(default_factory=list)
    draft: DraftReply | None = None
    escalated: bool = False
    escalation_reason: str = ""
    error: str | None = None
    # Seconds per agent (CLASSIFIER, KB_SEARCHER, REPLY_WRITER) and for the whole run.
    durations: dict[str, float] = Field(default_factory=dict)
    total_seconds: float = 0.0


def escalation_reason(classification: ClassificationResult) -> str:
    """Why a ticket goes to a human, or "" when the AI may draft a reply.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-22
    @description Rule from BE-008: URGENT, or confidence below CONFIDENCE_THRESHOLD. The Flow also
    escalates an unreadable classification and an ungrounded draft (BE-014).
    """
    if classification.priority == TicketPriority.URGENT:
        return "Urgent ticket"
    if classification.confidence < settings.confidence_threshold:
        return f"Low confidence ({classification.confidence:.2f})"
    return ""


class TicketFlow(Flow[TicketFlowState]):
    """Runs the three agents for one ticket and reports every step through `on_step`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-22
    @description A failing step is reported as FAILED and saved in `state.error`; the Flow then
    stops without raising, so the caller decides what to do. Transient LLM errors are retried
    per step; an unreadable classifier answer or an ungrounded draft escalates (BE-014). The
    agent functions can be replaced in tests (`classify_fn`, `search_fn`, `write_fn`).
    """

    def __init__(
        self,
        on_step: OnStep | None = None,
        classify_fn: Callable[[str, str], ClassificationResult] | None = None,
        search_fn: Callable[..., tuple[list[FoundArticle], list[KbSearchHit]]] | None = None,
        write_fn: Callable[..., DraftReply] | None = None,
        **kwargs: Any,
    ) -> None:
        # No console boxes per step: the steps are reported through on_step and the logs.
        kwargs.setdefault("suppress_flow_events", True)
        super().__init__(**kwargs)
        self._on_step = on_step
        self._classify = classify_fn or classify_ticket
        self._search = search_fn or search_articles
        self._write = write_fn or write_reply
        self._started_at = 0.0
        self._last_error: Exception | None = None

    def _report(
        self, agent: AgentName, state: StepState, output: dict[str, Any] | None = None
    ) -> None:
        if self._on_step is not None:
            self._on_step(agent, state, output)

    def _run_step(self, agent: AgentName, work: Callable[[], BaseModel]) -> BaseModel | None:
        """Run one agent: report RUNNING, then DONE with its output or FAILED with the error.

        Timeouts, rate limits and server errors are retried first (`call_with_retries`).
        """
        self._report(agent, StepState.RUNNING)
        started = time.perf_counter()
        self._last_error = None
        try:
            output = call_with_retries(work, f"Agent {agent}")
        except Exception as error:  # noqa: BLE001  (any agent error ends the run as FAILED)
            self._last_error = error
            # Only the error type is logged: the message may quote ticket text.
            logger.warning("Agent %s failed: %s", agent, type(error).__name__)
            self.state.error = f"{agent} failed: {type(error).__name__}"
            self._report(agent, StepState.FAILED, {"error": type(error).__name__})
            return None
        finally:
            self.state.durations[agent.value] = round(time.perf_counter() - started, 2)
        self._report(agent, StepState.DONE, output.model_dump(mode="json"))
        return output

    def _finish(self) -> None:
        self.state.total_seconds = round(time.perf_counter() - self._started_at, 2)

    @start()
    def classify(self) -> None:
        self._started_at = time.perf_counter()
        result = self._run_step(
            AgentName.CLASSIFIER, lambda: self._classify(self.state.subject, self.state.body)
        )
        if isinstance(result, ClassificationResult):
            self.state.classification = result
        elif isinstance(self._last_error, AgentOutputError | ValidationError):
            # An answer that does not fit the labels is never guessed: a human takes it (BE-014).
            self.state.error = None
            self.state.escalation_reason = UNREADABLE_CLASSIFICATION

    @router(classify)
    def route(self) -> str:
        if self.state.classification is None and self.state.escalation_reason:
            return ROUTE_ESCALATE
        if self.state.classification is None:
            # The classifier failed: the other agents never run.
            self._report(AgentName.KB_SEARCHER, StepState.SKIPPED)
            self._report(AgentName.REPLY_WRITER, StepState.SKIPPED)
            self._finish()
            return ROUTE_FAILED
        reason = escalation_reason(self.state.classification)
        return ROUTE_ESCALATE if reason else ROUTE_DRAFT

    @listen(ROUTE_ESCALATE)
    def escalate_to_human(self) -> None:
        if self.state.classification is not None:
            self.state.escalation_reason = escalation_reason(self.state.classification)
        self.state.escalated = True
        self._report(AgentName.KB_SEARCHER, StepState.SKIPPED)
        self._report(AgentName.REPLY_WRITER, StepState.SKIPPED)
        self._finish()

    @listen(ROUTE_DRAFT)
    def draft_reply(self) -> None:
        classification = self.state.classification
        if classification is None:  # cannot happen after the router; keeps the type checker happy
            return
        hits: list[KbSearchHit] = []

        def search() -> BaseModel:
            nonlocal hits
            articles, hits = self._search(
                self.state.subject, self.state.body, classification.category
            )
            self.state.articles = articles
            return _ArticlesOutput(articles=articles)

        if self._run_step(AgentName.KB_SEARCHER, search) is None:
            self._report(AgentName.REPLY_WRITER, StepState.SKIPPED)
            self._finish()
            return

        reply = self._run_step(
            AgentName.REPLY_WRITER,
            lambda: self._write(
                self.state.subject, self.state.body, self.state.customer_name, hits
            ),
        )
        if isinstance(reply, DraftReply):
            self.state.draft = reply
            if not reply.grounded:
                # No valid source: a human answers instead of an unchecked draft (BE-014).
                self.state.escalated = True
                self.state.escalation_reason = NOT_GROUNDED
        self._finish()


class _ArticlesOutput(BaseModel):
    # Wraps the searcher's list, so every step reports a dict.
    articles: list[FoundArticle]


def run_ticket_flow(
    subject: str,
    body: str,
    customer_name: str,
    ticket_id: int | None = None,
    on_step: OnStep | None = None,
) -> TicketFlowState:
    """Run the whole pipeline for one ticket and return the final state.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-15
    @description Never raises for agent errors: check `state.error`.
    """
    flow = TicketFlow(on_step=on_step)
    flow.kickoff(
        inputs={
            "ticket_id": ticket_id,
            "subject": subject,
            "body": body,
            "customer_name": customer_name,
        }
    )
    return flow.state
