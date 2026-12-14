import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Outlet, useLocation } from 'react-router';

import type { AnalyticsSummary } from '~/shared/lib/api-types';
import { zonedToday } from '~/shared/lib/format';
import { EMPTY_SUMMARY } from '~/shared/test/auth';
import { renderRoutes } from '~/shared/test/render';
import { server } from '~/shared/test/server';

import { presetStart } from '../constants';
import Dashboard, { clientLoader } from './dashboard';

const SUMMARY: AnalyticsSummary = {
  total_tickets: 1234,
  by_category: { BILLING: 2, TECHNICAL: 1, ACCOUNT: 0, GENERAL: 0 },
  by_priority: { LOW: 1, MEDIUM: 0, HIGH: 1, URGENT: 1 },
  by_status: { NEW: 1, AI_DRAFTED: 1, ESCALATED: 1, APPROVED: 1, REJECTED: 0, RESOLVED: 0 },
  approved_without_edits_pct: 66.7,
  escalation_rate_pct: 33.3,
  avg_processing_seconds: 4,
  failed_runs: 1,
};

/** Layout stand-in that also prints the current query string. */
function ShellWithUrl() {
  const { search } = useLocation();
  return (
    <>
      <output data-testid="url">{search}</output>
      <Outlet />
    </>
  );
}

/** Serves `summary` and records the query string of every call. */
function serveSummary(summary: AnalyticsSummary) {
  const queries: string[] = [];
  server.use(
    http.get('*/api/analytics/summary', ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json(summary);
    }),
  );
  return queries;
}

function renderDashboard(entry = '/?range=custom&from=2026-09-01&to=2026-09-07') {
  return renderRoutes(
    [
      {
        path: '/',
        Component: ShellWithUrl,
        children: [{ index: true, Component: Dashboard, loader: clientLoader }],
      },
    ],
    entry,
  );
}

/** The `<dd>` value next to a KPI label. */
const kpiValue = (label: string) => screen.getByText(label).closest('div')?.nextElementSibling;

describe('dashboard › page', () => {
  it('should show the server numbers, only formatted', async () => {
    serveSummary(SUMMARY);
    renderDashboard();

    await screen.findByText('Total tickets');
    expect(kpiValue('Total tickets')).toHaveTextContent('1,234');
    expect(kpiValue('Approved without edits')).toHaveTextContent('66.7%');
    expect(kpiValue('Escalation rate')).toHaveTextContent('33.3%');
    expect(kpiValue('Avg AI processing time')).toHaveTextContent('4 s');
    expect(kpiValue('Failed AI runs')).toHaveTextContent('1');
  });

  it('should give every chart a table with the same numbers', async () => {
    serveSummary(SUMMARY);
    renderDashboard();

    const table = await screen.findByRole('table', { name: 'Tickets by category' });
    expect(within(table).getByRole('row', { name: 'Billing 2' })).toBeInTheDocument();
    expect(within(table).getByRole('row', { name: 'Account 0' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Tickets by priority' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Tickets by status' })).toBeInTheDocument();
  });

  it('should show zeros and "No data yet" for an empty range', async () => {
    serveSummary(EMPTY_SUMMARY);
    renderDashboard();

    expect(await screen.findByText('No data yet')).toBeInTheDocument();
    expect(kpiValue('Total tickets')).toHaveTextContent('0');
    expect(kpiValue('Approved without edits')).toHaveTextContent('0%');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('should send the URL dates to the API', async () => {
    const queries = serveSummary(SUMMARY);
    renderDashboard();

    await screen.findByText('Total tickets');
    expect(queries).toEqual(['?from=2026-09-01&to=2026-09-07']);
  });

  it('should load new numbers when the range changes', async () => {
    const queries = serveSummary(SUMMARY);
    const { user } = renderDashboard();
    await screen.findByText('Total tickets');

    await user.click(screen.getByRole('radio', { name: '7 days' }));

    const today = zonedToday();
    const from = presetStart('7d', today);
    await waitFor(() => expect(queries.at(-1)).toBe(`?from=${from}&to=${today}`));
    // The URL changes once the new numbers have loaded.
    await waitFor(() =>
      expect(screen.getByTestId('url')).toHaveTextContent(`?range=7d&from=${from}&to=${today}`),
    );
  });

  it('should replace a URL without dates with the 30-day default', async () => {
    const queries = serveSummary(SUMMARY);
    renderDashboard('/');

    await screen.findByText('Total tickets');
    const today = zonedToday();
    const from = presetStart('30d', today);
    expect(screen.getByTestId('url')).toHaveTextContent(`?range=30d&from=${from}&to=${today}`);
    // One call only: the loader redirects first instead of loading twice.
    expect(queries).toEqual([`?from=${from}&to=${today}`]);
  });
});
