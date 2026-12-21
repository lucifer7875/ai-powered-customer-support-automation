"""A fake LLM for agent tests: returns prepared answers, never calls a provider."""

import json
from typing import Any

from crewai.llms.base_llm import BaseLLM


class FakeLLM(BaseLLM):
    """Answers each call with the next prepared reply and keeps the prompts it was sent."""

    replies: list[str] = []
    prompts: list[str] = []

    def call(  # noqa: PLR0913  (the signature CrewAI calls)
        self,
        messages: Any,
        tools: Any = None,
        callbacks: Any = None,
        available_functions: Any = None,
        from_task: Any = None,
        from_agent: Any = None,
        response_model: Any = None,
    ) -> str:
        if isinstance(messages, str):
            self.prompts.append(messages)
        else:
            self.prompts.append("\n".join(str(message["content"]) for message in messages))
        return self.replies.pop(0)


def fake_llm(*replies: str | dict[str, Any]) -> FakeLLM:
    """FakeLLM with the given replies; dicts are sent as JSON."""
    texts = [reply if isinstance(reply, str) else json.dumps(reply) for reply in replies]
    return FakeLLM(model="fake", replies=texts, prompts=[])
