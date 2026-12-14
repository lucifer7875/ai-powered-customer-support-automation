"""Import every model here so Alembic can find it for autogenerate."""

from app.db.base import Base  # noqa: F401
from app.models.ai_run import AgentStep, AiRun  # noqa: F401
from app.models.kb_article import KbArticle  # noqa: F401
from app.models.reply import Reply  # noqa: F401
from app.models.ticket import Ticket  # noqa: F401
