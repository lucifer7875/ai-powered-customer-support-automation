// Server enums → UI labels and badge tones. One label map (and tone map) per enum, typed with
// `Record<Enum, …>` so a new server value fails type-check until it has a label.
// Tones: danger = needs action now, warning = needs a human, info = AI at work, success = done well.

import type { Tone } from '~/shared/components/status-badge';
import type {
  AgentName,
  RunStatus,
  Sentiment,
  StepState,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  TraceOutcome,
} from '~/shared/lib/api-types';

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  NEW: 'New',
  AI_DRAFTED: 'AI drafted',
  ESCALATED: 'Escalated',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  RESOLVED: 'Resolved',
};

export const TICKET_STATUS_TONE: Record<TicketStatus, Tone> = {
  NEW: 'neutral',
  AI_DRAFTED: 'info',
  ESCALATED: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  RESOLVED: 'neutral',
};

export const TICKET_CATEGORY_LABEL: Record<TicketCategory, string> = {
  BILLING: 'Billing',
  TECHNICAL: 'Technical',
  ACCOUNT: 'Account',
  GENERAL: 'General',
};

// Categories are not a state, so they share one quiet tone.
export const TICKET_CATEGORY_TONE: Record<TicketCategory, Tone> = {
  BILLING: 'neutral',
  TECHNICAL: 'neutral',
  ACCOUNT: 'neutral',
  GENERAL: 'neutral',
};

export const TICKET_PRIORITY_LABEL: Record<TicketPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const TICKET_PRIORITY_TONE: Record<TicketPriority, Tone> = {
  LOW: 'neutral',
  MEDIUM: 'info',
  HIGH: 'warning',
  URGENT: 'danger',
};

export const SENTIMENT_LABEL: Record<Sentiment, string> = {
  POSITIVE: 'Positive',
  NEUTRAL: 'Neutral',
  NEGATIVE: 'Negative',
};

export const SENTIMENT_TONE: Record<Sentiment, Tone> = {
  POSITIVE: 'success',
  NEUTRAL: 'neutral',
  NEGATIVE: 'warning',
};

export const RUN_STATUS_LABEL: Record<RunStatus, string> = {
  QUEUED: 'Queued',
  RUNNING: 'Running',
  DONE: 'Done',
  FAILED: 'Failed',
};

export const RUN_STATUS_TONE: Record<RunStatus, Tone> = {
  QUEUED: 'neutral',
  RUNNING: 'info',
  DONE: 'success',
  FAILED: 'danger',
};

export const AGENT_NAME_LABEL: Record<AgentName, string> = {
  CLASSIFIER: 'Classifier',
  KB_SEARCHER: 'KB Searcher',
  REPLY_WRITER: 'Reply Writer',
};

export const STEP_STATE_LABEL: Record<StepState, string> = {
  PENDING: 'Pending',
  RUNNING: 'Running',
  DONE: 'Done',
  FAILED: 'Failed',
  SKIPPED: 'Skipped',
};

export const STEP_STATE_TONE: Record<StepState, Tone> = {
  PENDING: 'neutral',
  RUNNING: 'info',
  DONE: 'success',
  FAILED: 'danger',
  SKIPPED: 'neutral',
};

export const TRACE_OUTCOME_LABEL: Record<TraceOutcome, string> = {
  RUNNING: 'Still running',
  DRAFTED: 'Draft written',
  ESCALATED: 'Sent to a person',
  FAILED: 'Run failed',
};

export const TRACE_OUTCOME_TONE: Record<TraceOutcome, Tone> = {
  RUNNING: 'info',
  DRAFTED: 'success',
  ESCALATED: 'warning',
  FAILED: 'danger',
};
