"""Builds the LLM the agents use, from settings (provider and model are configurable)."""

from crewai import LLM

from app.core.config import settings


class LlmNotConfiguredError(RuntimeError):
    """LLM_API_KEY is empty, so no agent can run."""


def build_llm() -> LLM:
    """The LLM for every agent, e.g. `gemini/gemini-3.5-flash` or `deepseek/deepseek-chat`.

    @author Hardiksinh Rajput
    @maintainer Hardiksinh Rajput
    @since 2026-12-15
    @updated 2026-12-22
    @description `LLM_MODEL` is `<provider>/<model>`. Gemini uses CrewAI's native client;
    DeepSeek and OpenRouter use its OpenAI-compatible client. `LLM_BASE_URL` is only needed for
    a custom endpoint. Low temperature: labels and grounded replies should not be creative.
    """
    if not settings.llm_api_key:
        raise LlmNotConfiguredError("LLM_API_KEY is not set")
    options: dict[str, object] = {
        "model": settings.llm_model,
        "api_key": settings.llm_api_key,
        "temperature": settings.llm_temperature,
        "timeout": settings.llm_timeout_seconds,
        # Retries happen once per agent step in the Flow (`call_with_retries`), for every
        # provider; client retries on top would multiply the attempts.
        "max_retries": 0,
    }
    if settings.llm_base_url:
        options["base_url"] = settings.llm_base_url
    return LLM(**options)  # type: ignore[arg-type]
