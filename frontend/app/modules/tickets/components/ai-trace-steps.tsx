import { FileText } from 'lucide-react';
import { Link } from 'react-router';

import { StatusBadge } from '~/shared/components/status-badge';
import {
  SENTIMENT_LABEL,
  SENTIMENT_TONE,
  STEP_STATE_LABEL,
  STEP_STATE_TONE,
  TICKET_CATEGORY_LABEL,
  TICKET_CATEGORY_TONE,
  TICKET_PRIORITY_LABEL,
  TICKET_PRIORITY_TONE,
  TRACE_OUTCOME_LABEL,
  TRACE_OUTCOME_TONE,
} from '~/shared/constants/status';
import { useAuth } from '~/shared/hooks/use-auth';
import type { AgentName, AiTrace, TraceArticle } from '~/shared/lib/api-types';
import { formatDecimal, formatPercent } from '~/shared/lib/format';

type TraceStep = AiTrace['steps'][number];

const muted = 'text-sm text-muted-foreground';

/** One numbered section: title, what the agent does, its state and time, then its output. */
function Section({
  index,
  title,
  about,
  step,
  children,
}: {
  index: number;
  title: string;
  about: string;
  step?: TraceStep;
  children: React.ReactNode;
}) {
  return (
    <li className="relative space-y-3 border-l pb-6 pl-6 last:border-transparent last:pb-0">
      <span className="absolute -left-3 flex size-6 items-center justify-center rounded-full border bg-background text-xs font-semibold">
        {index}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-medium">{title}</h3>
        {step && (
          <StatusBadge label={STEP_STATE_LABEL[step.state]} tone={STEP_STATE_TONE[step.state]} />
        )}
        {step?.duration_ms != null && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatDecimal(step.duration_ms / 1000)} s
          </span>
        )}
      </div>
      <p className={muted}>{about}</p>
      {children}
    </li>
  );
}

/** Text for a step that produced nothing to show: skipped, failed, still running or never ran. */
function NoOutput({ step }: { step?: TraceStep }) {
  if (!step) return <p className={muted}>Did not run.</p>;
  if (step.state === 'SKIPPED')
    return <p className={muted}>Skipped: a person takes this ticket.</p>;
  if (step.state === 'FAILED') {
    return <p className="text-sm text-destructive">Failed: {step.error ?? 'unknown error'}</p>;
  }
  if (step.state === 'DONE') return <p className={muted}>No output was saved.</p>;
  return <p className={muted}>Not finished yet.</p>;
}

function ClassifierOutput({ trace }: { trace: AiTrace }) {
  const result = trace.classification;
  if (!result) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge
          label={TICKET_CATEGORY_LABEL[result.category]}
          tone={TICKET_CATEGORY_TONE[result.category]}
        />
        <StatusBadge
          label={TICKET_PRIORITY_LABEL[result.priority]}
          tone={TICKET_PRIORITY_TONE[result.priority]}
        />
        <StatusBadge
          label={SENTIMENT_LABEL[result.sentiment]}
          tone={SENTIMENT_TONE[result.sentiment]}
        />
      </div>
      <p className="text-sm">
        Confidence <strong className="tabular-nums">{formatPercent(result.confidence)}</strong>
        <span className="text-muted-foreground">
          {' '}
          (a draft needs {formatPercent(trace.confidence_threshold)} or more)
        </span>
      </p>
      <blockquote className="border-l-2 pl-3 text-sm text-muted-foreground italic">
        {result.reasoning}
      </blockquote>
    </div>
  );
}

function ArticleTitle({ article }: { article: TraceArticle }) {
  const { can } = useAuth();
  if (!can('kb.view')) return <span className="font-medium">{article.title}</span>;
  return (
    <Link
      to={`/kb?article=${article.id}`}
      className="font-medium hover:underline focus-visible:underline"
    >
      {article.title}
    </Link>
  );
}

function ArticleList({ articles }: { articles: TraceArticle[] }) {
  if (articles.length === 0) return <p className={muted}>No matching article was found.</p>;
  return (
    <ul className="space-y-3">
      {articles.map((article) => (
        <li key={article.id} className="flex gap-2 text-sm">
          <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <ArticleTitle article={article} />
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatPercent(article.score)} match
              </span>
            </div>
            {article.reason && <p className="text-muted-foreground">{article.reason}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function DraftOutput({ trace }: { trace: AiTrace }) {
  const draft = trace.draft;
  if (!draft) return null;
  const titles = new Map(trace.articles.map((article) => [article.id, article.title]));
  const cited = draft.source_article_ids.map((id) => titles.get(id) ?? `Article #${id}`);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge
          label={draft.grounded ? 'Grounded in the KB' : 'Not grounded'}
          tone={draft.grounded ? 'success' : 'danger'}
        />
        <span className="text-muted-foreground">
          Cites: {cited.length > 0 ? cited.join(', ') : 'no article'}
        </span>
      </div>
      <p className="rounded-lg border bg-muted/40 p-3 text-sm whitespace-pre-wrap">{draft.body}</p>
    </div>
  );
}

function stepOf(trace: AiTrace, agent: AgentName): TraceStep | undefined {
  return trace.steps.find((step) => step.agent === agent);
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-22
 * @updated 2026-12-22
 * @description The latest AI run as four numbered steps: Classifier output, the routing decision
 * (outcome and the server's reason), the articles the KB Searcher found with their match score, and
 * the Reply Writer's draft with the articles it cites. Values and the reason come from the server.
 */
export function AiTraceSteps({ trace }: { trace: AiTrace }) {
  const classifier = stepOf(trace, 'CLASSIFIER');
  const searcher = stepOf(trace, 'KB_SEARCHER');
  const writer = stepOf(trace, 'REPLY_WRITER');
  return (
    <ol className="ml-3">
      <Section
        index={1}
        title="Classifier"
        about="Reads the ticket and picks a category, priority and sentiment, with how sure it is."
        step={classifier}
      >
        {trace.classification ? <ClassifierOutput trace={trace} /> : <NoOutput step={classifier} />}
      </Section>
      <Section
        index={2}
        title="Decision"
        about="Urgent tickets and answers below the confidence threshold go to a person; the rest get a draft."
      >
        {trace.decision && (
          <div className="space-y-2">
            <StatusBadge
              label={TRACE_OUTCOME_LABEL[trace.decision.outcome]}
              tone={TRACE_OUTCOME_TONE[trace.decision.outcome]}
            />
            <p className="text-sm">{trace.decision.reason}</p>
          </div>
        )}
      </Section>
      <Section
        index={3}
        title="KB Searcher"
        about="Searches the knowledge base for articles that answer the ticket."
        step={searcher}
      >
        {searcher?.state === 'DONE' ? (
          <ArticleList articles={trace.articles} />
        ) : (
          <NoOutput step={searcher} />
        )}
      </Section>
      <Section
        index={4}
        title="Reply Writer"
        about="Writes a reply from the articles found only, and must cite at least one of them."
        step={writer}
      >
        {trace.draft ? <DraftOutput trace={trace} /> : <NoOutput step={writer} />}
      </Section>
    </ol>
  );
}
