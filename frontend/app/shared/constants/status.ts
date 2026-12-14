// Server enums → UI labels and badge tones. One label map (and tone map) per enum, typed with
// `Record<Enum, …>` so a new server value fails type-check until it has a label.

import type { Tone } from '~/shared/components/status-badge';

/** Example enum: replace / add your own (use the enum type your API client exports, if any). */
export type RecordStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export const RECORD_STATUS_LABEL: Record<RecordStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  ARCHIVED: 'Archived',
};

export const RECORD_STATUS_TONE: Record<RecordStatus, Tone> = {
  ACTIVE: 'success',
  INACTIVE: 'neutral',
  ARCHIVED: 'warning',
};
