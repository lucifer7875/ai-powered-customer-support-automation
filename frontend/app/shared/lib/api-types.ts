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
 * to this shape with BE-009.
 */
export interface TicketDetail extends TicketListItem {
  body: string;
  sentiment: Sentiment | null;
  confidence: number | null;
  classification_reasoning: string | null;
  updated_at: string;
}

// ---------- Analytics (`/api/analytics`, ticket service) ----------

/** Query params of `GET /api/analytics/summary`: UTC days `YYYY-MM-DD`, both inclusive. */
export interface AnalyticsParams {
  from?: string;
  to?: string;
}

/**
 * `GET /api/analytics/summary`: every dashboard number, computed on the server. Every enum key is
 * always present; percentages are 0-100 with 1 decimal; zeros when there is no data.
 */
export interface AnalyticsSummary {
  total_tickets: number;
  by_category: Record<TicketCategory, number>;
  by_priority: Record<TicketPriority, number>;
  by_status: Record<TicketStatus, number>;
  approved_without_edits_pct: number;
  escalation_rate_pct: number;
  avg_processing_seconds: number;
  failed_runs: number;
}

// ---------- Auth (`/api/auth`, auth service) ----------

/** A permission key `<module>.<right>`, e.g. `tickets.view` (auth service `app/core/permissions.py`). */
export type PermissionKey =
  | 'tickets.view'
  | 'tickets.create'
  | 'tickets.edit'
  | 'tickets.delete'
  | 'tickets.review'
  | 'kb.view'
  | 'kb.create'
  | 'kb.edit'
  | 'kb.delete'
  | 'dashboard.view'
  | 'users.view'
  | 'users.create'
  | 'users.edit'
  | 'users.delete'
  | 'roles.view'
  | 'roles.create'
  | 'roles.edit'
  | 'roles.delete';

export interface RoleBrief {
  id: number;
  name: string;
  /** True for Super Admin (every right, cannot be edited). */
  is_system: boolean;
}

/** `GET /api/auth/me`, `POST /api/auth/login` and `POST /api/auth/refresh`. */
export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: RoleBrief;
  permissions: PermissionKey[];
}

/** Body of `POST /api/auth/login`. */
export interface LoginInput {
  email: string;
  password: string;
}

/** Body of `POST /api/auth/change-password` (204). */
export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
}

/** Body of `POST /api/auth/forgot-password` (202 with `MessageResponse`, same for any email). */
export interface ForgotPasswordInput {
  email: string;
}

/** Body of `POST /api/auth/reset-password` (204). */
export interface ResetPasswordInput {
  token: string;
  new_password: string;
}

export interface MessageResponse {
  message: string;
}
