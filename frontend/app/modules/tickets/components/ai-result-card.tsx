import { FileText } from 'lucide-react';
import { Link } from 'react-router';

import { StatusBadge } from '~/shared/components/status-badge';
import { Card, CardContent, CardHeader, CardTitle } from '~/shared/components/ui/card';
import {
  SENTIMENT_LABEL,
  SENTIMENT_TONE,
  TICKET_CATEGORY_LABEL,
  TICKET_CATEGORY_TONE,
  TICKET_PRIORITY_LABEL,
  TICKET_PRIORITY_TONE,
} from '~/shared/constants/status';
import { useAuth } from '~/shared/hooks/use-auth';
import type { TicketDetail, TicketSource } from '~/shared/lib/api-types';
import { formatPercent } from '~/shared/lib/format';

function Classification({ ticket }: { ticket: TicketDetail }) {
  if (!ticket.category || !ticket.priority) {
    return <p className="text-sm text-muted-foreground">Not classified yet.</p>;
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge
          label={TICKET_CATEGORY_LABEL[ticket.category]}
          tone={TICKET_CATEGORY_TONE[ticket.category]}
        />
        <StatusBadge
          label={TICKET_PRIORITY_LABEL[ticket.priority]}
          tone={TICKET_PRIORITY_TONE[ticket.priority]}
        />
        {ticket.sentiment && (
          <StatusBadge
            label={SENTIMENT_LABEL[ticket.sentiment]}
            tone={SENTIMENT_TONE[ticket.sentiment]}
          />
        )}
        {ticket.confidence !== null && (
          <span className="text-xs text-muted-foreground">
            Confidence {formatPercent(ticket.confidence)}
          </span>
        )}
      </div>
      {ticket.classification_reasoning && (
        <p className="text-sm text-muted-foreground">{ticket.classification_reasoning}</p>
      )}
    </div>
  );
}

/** Source title; a link to `/kb?article=<id>` for users who may open the knowledge base. */
function SourceTitle({ source }: { source: TicketSource }) {
  const { can } = useAuth();
  if (source.deleted) {
    return (
      <span className="flex-1 text-muted-foreground italic">Deleted article (#{source.id})</span>
    );
  }
  if (!can('kb.view')) return <span className="flex-1">{source.title}</span>;
  return (
    <Link
      to={`/kb?article=${source.id}`}
      className="flex-1 hover:underline focus-visible:underline"
    >
      {source.title}
    </Link>
  );
}

function SourceItem({ source }: { source: TicketSource }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <SourceTitle source={source} />
      {source.score !== null && (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatPercent(source.score)} match
        </span>
      )}
    </li>
  );
}

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description AI result (FE-005): category, priority, sentiment, confidence and reasoning, then the
 * knowledge base articles the draft is based on (a deleted article shows as such). All values come
 * from the server; the UI only formats them.
 */
export function AiResultCard({ ticket }: { ticket: TicketDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">AI result</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <Classification ticket={ticket} />
        {ticket.sources.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Sources</h3>
            <ul className="space-y-2">
              {ticket.sources.map((source) => (
                <SourceItem key={source.id} source={source} />
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
