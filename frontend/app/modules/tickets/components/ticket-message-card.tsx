import { Card, CardContent, CardHeader, CardTitle } from '~/shared/components/ui/card';
import type { TicketDetail } from '~/shared/lib/api-types';
import { formatDateTime, formatRelative } from '~/shared/lib/format';

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since 2026-12-21
 * @updated 2026-12-21
 * @description The customer's ticket (FE-005): who sent it, when, the subject and the message.
 * The message keeps its line breaks and is shown as plain text (never as HTML).
 */
export function TicketMessageCard({ ticket }: { ticket: TicketDetail }) {
  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="text-base">{ticket.subject}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {ticket.customer_name} &lt;{ticket.customer_email}&gt; ·{' '}
          <time dateTime={ticket.created_at} title={formatDateTime(ticket.created_at)}>
            {formatRelative(ticket.created_at)}
          </time>
        </p>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{ticket.body}</p>
      </CardContent>
    </Card>
  );
}
