// Types for the backend API (Swagger: http://localhost:8000/docs). Keys mirror the JSON exactly
// (snake_case, `null` where the server sends null): no mapping layer. Rules: project-specific
// `templates/api-contract.md`. Add a shape here when its endpoint exists on the server.

// ---------- Enums (server values; labels and tones in `shared/constants/status.ts`) ----------

export type TicketCategory = 'BILLING' | 'TECHNICAL' | 'ACCOUNT' | 'GENERAL';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type Sentiment = 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE';

export type TicketStatus =
  'NEW' | 'AI_DRAFTED' | 'ESCALATED' | 'APPROVED' | 'REJECTED' | 'RESOLVED';

export type RunStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';

export type AgentName = 'CLASSIFIER' | 'KB_SEARCHER' | 'REPLY_WRITER';

export type StepState = 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' | 'SKIPPED';

// ---------- Common ----------

/** One page of a list endpoint. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/** Body of every error response; `shared/lib/api.ts` turns it into an `ApiError`. */
export interface ApiErrorBody {
  code: string;
  message: string;
  field_errors: Record<string, string>;
  request_id: string;
}

export type SortOrder = 'asc' | 'desc';

// ---------- Tickets (`/api/tickets`) ----------

/** Body of `POST /api/tickets`. */
export interface TicketCreateInput {
  customer_name: string;
  customer_email: string;
  subject: string;
  body: string;
}

/** Query params of `GET /api/tickets`. */
export interface TicketListParams {
  status?: TicketStatus;
  category?: TicketCategory;
  priority?: TicketPriority;
  q?: string;
  sort?: 'created_at' | 'priority' | 'status';
  order?: SortOrder;
  page?: number;
  page_size?: number;
}

/** One row of `GET /api/tickets`; classification fields stay null until the AI run finishes. */
export interface TicketListItem {
  id: number;
  customer_name: string;
  customer_email: string;
  subject: string;
  status: TicketStatus;
  category: TicketCategory | null;
  priority: TicketPriority | null;
  created_at: string;
}

/**
 * `GET /api/tickets/{id}` and `POST /api/tickets` (201). Latest run, reply and KB sources are added
 * to this shape with BE-009 (Phase 4).
 */
export interface TicketDetail extends TicketListItem {
  body: string;
  sentiment: Sentiment | null;
  confidence: number | null;
  classification_reasoning: string | null;
  updated_at: string;
}
