"""Domain enums shared by models, schemas and services (values from requirement.md §4)."""

from enum import StrEnum


class TicketCategory(StrEnum):
    """Ticket category set by the Classifier agent.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Billing, technical, account or general question.
    """

    BILLING = "BILLING"
    TECHNICAL = "TECHNICAL"
    ACCOUNT = "ACCOUNT"
    GENERAL = "GENERAL"


class TicketPriority(StrEnum):
    """Ticket priority set by the Classifier agent.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description LOW to URGENT; URGENT tickets are escalated to a human.
    """

    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    URGENT = "URGENT"


class Sentiment(StrEnum):
    """Customer sentiment set by the Classifier agent.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Tone of the customer's message.
    """

    POSITIVE = "POSITIVE"
    NEUTRAL = "NEUTRAL"
    NEGATIVE = "NEGATIVE"


class TicketStatus(StrEnum):
    """Ticket lifecycle status (see docs/architecture.md).

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description NEW -> AI_DRAFTED / ESCALATED -> APPROVED / REJECTED -> RESOLVED.
    """

    NEW = "NEW"
    AI_DRAFTED = "AI_DRAFTED"
    ESCALATED = "ESCALATED"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    RESOLVED = "RESOLVED"


class RunStatus(StrEnum):
    """Status of one AI pipeline run for a ticket.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description QUEUED -> RUNNING -> DONE or FAILED.
    """

    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    DONE = "DONE"
    FAILED = "FAILED"


class AgentName(StrEnum):
    """The three agents of the pipeline, in run order.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Classifier, KB Searcher, Reply Writer.
    """

    CLASSIFIER = "CLASSIFIER"
    KB_SEARCHER = "KB_SEARCHER"
    REPLY_WRITER = "REPLY_WRITER"


class StepState(StrEnum):
    """State of one agent step inside a run.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description SKIPPED is used for the KB Searcher and Reply Writer when a ticket is escalated.
    """

    PENDING = "PENDING"
    RUNNING = "RUNNING"
    DONE = "DONE"
    FAILED = "FAILED"
    SKIPPED = "SKIPPED"


class ReviewAction(StrEnum):
    """What the human reviewer did with an AI draft.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-14
    @updated 2026-12-14
    @description Approved (as-is or edited) or rejected.
    """

    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
