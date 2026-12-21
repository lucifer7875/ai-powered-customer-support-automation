"""Ticket status rules for the review actions (BE-011): the only place that decides transitions."""

from enum import StrEnum

from app.core.exceptions import InvalidStatusTransitionError
from app.models.enums import TicketStatus


class ReviewStep(StrEnum):
    """A human action on a ticket."""

    APPROVE = "approve"
    REJECT = "reject"
    RESOLVE = "resolve"


# action -> (statuses it is allowed from, status after it)
TRANSITIONS: dict[ReviewStep, tuple[frozenset[TicketStatus], TicketStatus]] = {
    ReviewStep.APPROVE: (frozenset({TicketStatus.AI_DRAFTED}), TicketStatus.APPROVED),
    ReviewStep.REJECT: (frozenset({TicketStatus.AI_DRAFTED}), TicketStatus.REJECTED),
    ReviewStep.RESOLVE: (
        frozenset({TicketStatus.APPROVED, TicketStatus.REJECTED, TicketStatus.ESCALATED}),
        TicketStatus.RESOLVED,
    ),
}


def next_status(current: TicketStatus, action: ReviewStep) -> TicketStatus:
    """The ticket's status after `action`, or 409 INVALID_STATUS_TRANSITION.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-21
    @updated 2026-12-21
    @description approve / reject only from AI_DRAFTED; resolve from APPROVED, REJECTED or
    ESCALATED. Everything else is refused.
    """
    allowed_from, after = TRANSITIONS[action]
    if current not in allowed_from:
        raise InvalidStatusTransitionError(f"A {current} ticket cannot be {action}d.")
    return after
