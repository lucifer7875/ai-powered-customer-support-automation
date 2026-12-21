"""CrewAI agents and the ticket Flow (BE-005 .. BE-008).

CrewAI sends anonymous usage data and traces to its own servers by default. Ticket text is customer
data, so both are switched off here, before any module of this package imports crewai. These are
switches read by the crewai library itself (not app settings), so they are set as env defaults;
`setdefault` keeps any value already set in the environment.
"""

import os

os.environ.setdefault("CREWAI_DISABLE_TELEMETRY", "true")
os.environ.setdefault("OTEL_SDK_DISABLED", "true")
os.environ.setdefault("CREWAI_TRACING_ENABLED", "false")
os.environ.setdefault("CREWAI_DISABLE_VERSION_CHECK", "true")
