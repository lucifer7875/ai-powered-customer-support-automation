import { ArrowDown, ArrowRight, UserRound } from 'lucide-react';

import { Spinner } from '~/shared/components/ui/spinner';
import type { AgentName, AiTrace, StepState } from '~/shared/lib/api-types';
import { formatPercent } from '~/shared/lib/format';
import { cn } from '~/shared/lib/utils';

/** How a box of the chart looks. Mapped from the server's step states and outcome only. */
type NodeLook = 'done' | 'active' | 'waiting' | 'skipped' | 'failed' | 'person';

/** Which way a decision box went: on to the next agent, to a person, or not decided yet. */
type Branch = 'next' | 'person' | 'none';

const LOOK_CLASS: Record<NodeLook, string> = {
  done: 'border-primary bg-primary/10',
  active:
    'border-primary bg-background ring-2 ring-primary/40 animate-pulse motion-reduce:animate-none',
  waiting: 'border-dashed bg-background text-muted-foreground',
  skipped: 'border-dashed bg-muted/40 text-muted-foreground opacity-60',
  failed: 'border-destructive bg-destructive/10',
  person: 'border-amber-500 bg-amber-500/10',
};

const LOOK_TEXT: Record<NodeLook, string> = {
  done: 'done',
  active: 'running now',
  waiting: 'waiting',
  skipped: 'skipped',
  failed: 'failed',
  person: 'sent to a person',
};

function stepState(trace: AiTrace, agent: AgentName): StepState {
  return trace.steps.find((step) => step.agent === agent)?.state ?? 'PENDING';
}

function lookOf(state: StepState): NodeLook {
  if (state === 'DONE') return 'done';
  if (state === 'RUNNING') return 'active';
  if (state === 'FAILED') return 'failed';
  if (state === 'SKIPPED') return 'skipped';
  return 'waiting';
}

function FlowBox({ title, detail, look }: { title: string; detail?: string; look: NodeLook }) {
  return (
    <div
      className={cn('w-full max-w-56 rounded-lg border px-3 py-2 text-center', LOOK_CLASS[look])}
    >
      <div className="flex items-center justify-center gap-2 text-sm font-medium">
        {look === 'active' && <Spinner className="size-3.5 motion-reduce:animate-none" />}
        {title}
      </div>
      {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
      <span className="sr-only">: {LOOK_TEXT[look]}</span>
    </div>
  );
}

function DownArrow({ dim }: { dim?: boolean }) {
  return (
    <ArrowDown
      className={cn('my-1 size-4', dim ? 'text-muted-foreground/40' : 'text-primary')}
      aria-hidden
    />
  );
}

/** A decision box with its "Yes: to a person" side branch. */
function DecisionRow({
  question,
  detail,
  branch,
}: {
  question: string;
  detail?: string;
  branch: Branch;
}) {
  const look: NodeLook = branch === 'none' ? 'waiting' : 'done';
  const toPerson = branch === 'person';
  return (
    <div className="flex w-full items-center justify-center gap-2">
      <FlowBox title={question} detail={detail} look={look} />
      <ArrowRight
        className={cn('size-4 shrink-0', toPerson ? 'text-amber-600' : 'text-muted-foreground/40')}
        aria-hidden
      />
      <div
        className={cn(
          'flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-xs',
          toPerson ? 'border-amber-500 bg-amber-500/10 font-medium' : 'border-dashed opacity-60',
        )}
      >
        <UserRound className="size-3.5" aria-hidden />
        {toPerson ? 'Yes: to a person' : 'Yes: person'}
      </div>
    </div>
  );
}

/** First decision: urgent or not sure goes to a person, otherwise on to the KB Searcher. */
function firstBranch(trace: AiTrace): Branch {
  const searcher = stepState(trace, 'KB_SEARCHER');
  if (searcher === 'RUNNING' || searcher === 'DONE' || searcher === 'FAILED') return 'next';
  if (trace.decision?.outcome === 'ESCALATED') return 'person';
  return 'none';
}

/** Second decision: a draft that cites no article goes to a person. */
function groundedBranch(trace: AiTrace): Branch {
  if (stepState(trace, 'REPLY_WRITER') !== 'DONE') return 'none';
  return trace.decision?.outcome === 'ESCALATED' ? 'person' : 'next';
}

function endBox(trace: AiTrace): { title: string; look: NodeLook } {
  const outcome = trace.decision?.outcome ?? 'RUNNING';
  if (outcome === 'DRAFTED') return { title: 'Draft ready for review', look: 'done' };
  if (outcome === 'ESCALATED') return { title: 'Sent to a person', look: 'person' };
  if (outcome === 'FAILED') return { title: 'Run failed: use Retry AI', look: 'failed' };
  return { title: 'Waiting for the AI', look: 'waiting' };
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-22
 * @updated 2026-12-22
 * @description Live flow chart of the latest run: Ticket, Classifier, the first decision (urgent
 * or confidence below the threshold goes to a person), KB Searcher, Reply Writer, the grounding
 * check, then the result. The running agent pulses, done boxes are filled, skipped ones are faded
 * and the branch taken is highlighted. Every box state comes from the server's step states and
 * decision outcome; the panel refreshes it while the run is going.
 */
export function AiTraceFlow({ trace }: { trace: AiTrace }) {
  const first = firstBranch(trace);
  const grounded = groundedBranch(trace);
  const end = endBox(trace);
  const confidence = trace.classification
    ? `Confidence ${formatPercent(trace.classification.confidence)}`
    : undefined;
  return (
    <figure aria-label="AI flow chart" className="flex flex-col items-center rounded-xl border p-4">
      <FlowBox title="Ticket received" look="done" />
      <DownArrow />
      <FlowBox
        title="Classifier"
        detail="labels and confidence"
        look={lookOf(stepState(trace, 'CLASSIFIER'))}
      />
      <DownArrow dim={first === 'none'} />
      <DecisionRow
        question={`Urgent, or below ${formatPercent(trace.confidence_threshold)}?`}
        detail={confidence}
        branch={first}
      />
      <DownArrow dim={first !== 'next'} />
      <FlowBox title="KB Searcher" look={lookOf(stepState(trace, 'KB_SEARCHER'))} />
      <DownArrow dim={first !== 'next'} />
      <FlowBox title="Reply Writer" look={lookOf(stepState(trace, 'REPLY_WRITER'))} />
      <DownArrow dim={grounded === 'none'} />
      <DecisionRow question="Cites no KB article?" branch={grounded} />
      <DownArrow dim={end.look === 'waiting'} />
      <FlowBox title={end.title} look={end.look} />
    </figure>
  );
}
