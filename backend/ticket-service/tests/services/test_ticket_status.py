"""Review status rules (BE-011): every status x action pair."""

import pytest

from app.core.exceptions import InvalidStatusTransitionError
from app.models.enums import TicketStatus
from app.services.ticket_status import ReviewStep, next_status

ALLOWED = {
    (TicketStatus.AI_DRAFTED, ReviewStep.APPROVE): TicketStatus.APPROVED,
    (TicketStatus.AI_DRAFTED, ReviewStep.REJECT): TicketStatus.REJECTED,
    (TicketStatus.APPROVED, ReviewStep.RESOLVE): TicketStatus.RESOLVED,
    (TicketStatus.REJECTED, ReviewStep.RESOLVE): TicketStatus.RESOLVED,
    (TicketStatus.ESCALATED, ReviewStep.RESOLVE): TicketStatus.RESOLVED,
}
ALL_PAIRS = [(status, action) for status in TicketStatus for action in ReviewStep]


@pytest.mark.parametrize(("current", "action"), ALL_PAIRS)
def test_every_pair_follows_the_table(current: TicketStatus, action: ReviewStep) -> None:
    expected = ALLOWED.get((current, action))

    if expected is None:
        with pytest.raises(InvalidStatusTransitionError):
            next_status(current, action)
    else:
        assert next_status(current, action) == expected
