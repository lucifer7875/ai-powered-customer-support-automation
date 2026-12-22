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
  /** Status of the newest AI run; null when the AI never ran (FE-010 "AI failed" flag). */
  latest_run_status: RunStatus | null;
}

/** Latest AI run of a ticket (detail page). `duration_ms` is null until the run ends. */
export interface TicketRun {
  id: number;
  status: RunStatus;
  escalated: boolean;
  duration_ms: number | null;
  error_message: string | null;
}

/** The AI draft and the review of it. `edited` is decided by the server. */
export interface TicketReply {
  id: number;
  draft_body: string;
  final_body: string | null;
  edited: boolean;
  review_action: 'APPROVED' | 'REJECTED' | null;
  reject_reason: string | null;
  reviewed_at: string | null;
}

/** A knowledge base article (`GET /api/kb/articles[/{id}]`); the embedding is never sent. */
export interface KbArticle {
  id: number;
  title: string;
  content: string;
  category: TicketCategory;
  created_at: string;
  updated_at: string;
}

/** Body of `POST /api/kb/articles` and `PUT /api/kb/articles/{id}` (PUT replaces all three). */
export interface KbArticleInput {
  title: string;
  content: string;
  category: TicketCategory;
}

/** A KB article the draft cites; `deleted` (title null) when the article was removed later. */
export interface TicketSource {
  id: number;
  title: string | null;
  score: number | null;
  deleted: boolean;
}

/**
 * `GET /api/tickets/{id}`, `POST /api/tickets` (201) and the review actions. Classification fields
 * are flat and null until the AI run finishes; `reply` is the latest one or null.
 */
export interface TicketDetail extends TicketListItem {
  body: string;
  sentiment: Sentiment | null;
  confidence: number | null;
  classification_reasoning: string | null;
  /** What the reviewer emailed when resolving; null when the short "resolved" email was sent. */
  resolution_message: string | null;
  updated_at: string;
  latest_run: TicketRun | null;
  reply: TicketReply | null;
  sources: TicketSource[];
}

/** Body of `POST /api/tickets/{id}/approve`: no `body` = send the draft as it is. */
export interface ApproveInput {
  body?: string;
}

/** Body of `POST /api/tickets/{id}/resolve`: no `message` = a short "resolved" email. */
export interface ResolveInput {
  message?: string;
}

/** Body of `POST /api/tickets/{id}/reject`. */
export interface RejectInput {
  reason: string;
}

/** `GET /api/tickets/{id}/status`: small payload polled by `useRunStatus` (live-updates.md). */
export interface RunStatusResponse {
  ticket_status: TicketStatus;
  /** Null for a ticket that never ran. */
  run: {
    id: number;
    status: RunStatus;
    started_at: string | null;
    finished_at: string | null;
    duration_ms: number | null;
    error_message: string | null;
  } | null;
  /** Always in pipeline order: CLASSIFIER, KB_SEARCHER, REPLY_WRITER. */
  steps: {
    agent: AgentName;
    state: StepState;
    started_at: string | null;
    finished_at: string | null;
  }[];
}

/** How a finished run ended, from `GET /api/tickets/{id}/ai-trace`. */
export type TraceOutcome = 'RUNNING' | 'DRAFTED' | 'ESCALATED' | 'FAILED';

/** One article the KB Searcher picked, with its similarity score (0-1) and why it helps. */
export interface TraceArticle {
  id: number;
  title: string;
  score: number;
  reason: string;
}

/**
 * `GET /api/tickets/{id}/ai-trace`: what each agent produced in the latest run and why the run
 * ended as it did. `decision.reason` is written by the server; `run` is null when the AI never ran.
 */
export interface AiTrace {
  run: {
    id: number;
    status: RunStatus;
    started_at: string | null;
    finished_at: string | null;
    duration_ms: number | null;
    error_message: string | null;
  } | null;
  decision: { outcome: TraceOutcome; reason: string } | null;
  /** The current `CONFIDENCE_THRESHOLD` (0-1): below it the AI does not draft. */
  confidence_threshold: number;
  /** In pipeline order; `error` is the error type of a FAILED step. */
  steps: {
    agent: AgentName;
    state: StepState;
    started_at: string | null;
    finished_at: string | null;
    duration_ms: number | null;
    error: string | null;
  }[];
  classification: {
    category: TicketCategory;
    priority: TicketPriority;
    sentiment: Sentiment;
    confidence: number;
    reasoning: string;
  } | null;
  articles: TraceArticle[];
  /** The Reply Writer's draft, also when it was not used (`grounded` false). */
  draft: { body: string; source_article_ids: number[]; grounded: boolean } | null;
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
  | 'roles.edit';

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
  /** Empty while `must_change_password` is true. */
  permissions: PermissionKey[];
  /** True after an admin set the password: the app sends the user to `/set-password` first. */
  must_change_password: boolean;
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

// ---------- Users (`/api/users`, auth service) ----------

/** A user as `GET /api/users` and `GET /api/users/{id}` return it (never a password). */
export interface User {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  /** True until the user chose their own password after an admin set it. */
  must_change_password: boolean;
  role: RoleBrief;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Query params of `GET /api/users`. */
export interface UserListParams {
  q?: string;
  role_id?: number;
  is_active?: boolean;
  sort?: 'name' | 'email' | 'created_at' | 'last_login_at';
  order?: SortOrder;
  page?: number;
  page_size?: number;
}

/**
 * A password typed by the admin, or `generate_password: true` for one made by the server. Send
 * exactly one; either way it is emailed to the user, who must change it at the next login.
 */
export interface PasswordChoiceInput {
  password?: string;
  generate_password?: boolean;
}

/** Body of `POST /api/users` (201). */
export interface UserCreateInput extends PasswordChoiceInput {
  name: string;
  email: string;
  role_id: number;
}

/** Body of `POST /api/users/{id}/reset-password` (204; Super Admin only). */
export type AdminPasswordResetInput = PasswordChoiceInput;

/** Body of `PUT /api/users/{id}` (passwords change only through the password flows). */
export interface UserUpdateInput {
  name: string;
  email: string;
  role_id: number;
  is_active: boolean;
}

// ---------- Roles and rights (`/api/roles`, `/api/permissions`, auth service) ----------

/** A role with its permission keys; Super Admin (`is_system`) lists every key. */
export interface Role {
  id: number;
  name: string;
  description: string;
  is_system: boolean;
  permissions: PermissionKey[];
  user_count: number;
  created_at: string;
  updated_at: string;
}

/** Body of `PUT /api/roles/{id}` (roles are a fixed set: never added or deleted). */
export interface RoleInput {
  name: string;
  description: string;
  permissions: PermissionKey[];
}

/** One right of a module, e.g. `{ key: 'tickets.view', right: 'view', label: 'View' }`. */
export interface PermissionRight {
  key: PermissionKey;
  right: string;
  label: string;
}

/** One row of the rights grid from `GET /api/permissions`, in the server's fixed order. */
export interface PermissionModule {
  key: string;
  label: string;
  rights: PermissionRight[];
}
