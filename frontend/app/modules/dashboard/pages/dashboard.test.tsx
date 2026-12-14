import { screen, waitFor } from '@testing-library/react';
import { Outlet, useLocation } from 'react-router';

import { formatCurrency, formatCurrencyCompact } from '~/shared/lib/format';
import { renderRoutes } from '~/shared/test/render';

import { TrendChart } from '../components/trend-chart';
import { sampleDashboardStats } from '../sample-data';
import Dashboard from './dashboard';

const RANGE = { from: '2026-09-01', to: '2026-09-07', preset: 'custom' as const };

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

function renderDashboard(entry = `/?from=${RANGE.from}&to=${RANGE.to}`) {
  return renderRoutes(
    [{ path: '/', Component: ShellWithUrl, children: [{ index: true, Component: Dashboard }] }],
    entry,
  );
}

const kpiValue = (label: string) =>
  screen.getByText(label).closest('[data-slot="card"]')?.querySelector('.font-heading');

describe('dashboard › page', () => {
  it('should render KPI values in the app currency, full value in the title', async () => {
    renderDashboard();
    const stats = sampleDashboardStats(RANGE);

    await screen.findByText('Revenue');
    expect(kpiValue('Revenue')).toHaveTextContent(formatCurrencyCompact(stats.kpis.revenue.value));
    expect(kpiValue('Revenue')).toHaveAttribute('title', formatCurrency(stats.kpis.revenue.value));
    expect(screen.getByText('Conversion rate')).toBeInTheDocument();
  });

  it('should change the data when the range changes', async () => {
    const { user } = renderDashboard();
    await screen.findByText('Revenue');
    const before = kpiValue('Revenue')?.getAttribute('title');

    await user.click(screen.getByRole('radio', { name: 'Today' }));

    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Today' })).toHaveAttribute('data-state', 'on'),
    );
    expect(kpiValue('Revenue')?.getAttribute('title')).not.toBe(before);
  });

  it('should write range, from and to to the URL for every preset', async () => {
    const { user } = renderDashboard();
    await screen.findByText('Revenue');
    const url = () => new URLSearchParams(screen.getByTestId('url').textContent ?? '');

    for (const [label, range] of [
      ['Today', 'today'],
      ['7 days', '7d'],
      ['30 days', '30d'],
      ['Monthly', 'month'],
      ['Quarterly', 'quarter'],
      ['Yearly', 'year'],
    ] as const) {
      await user.click(screen.getByRole('radio', { name: label }));
      await waitFor(() => expect(url().get('range')).toBe(range));
      expect(url().get('from')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(url().get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('should show the server KPI total on the trend, not a sum of the buckets', async () => {
    const trend = [
      { bucket: '2026-09-01', revenue: 1000, transactions: 1 },
      { bucket: '2026-09-02', revenue: 2000, transactions: 2 },
    ];
    const kpi = (value: number) => ({ value, previous: 0, series: [] });
    renderRoutes(
      [
        {
          path: '/',
          Component: () => (
            <TrendChart trend={trend} totals={{ revenue: kpi(99999), transactions: kpi(42) }} />
          ),
        },
      ],
      '/',
    );

    expect(await screen.findByText(`${formatCurrency(99999)} in this period`)).toBeInTheDocument();
  });

  it('should replace a URL without dates with the 30-day default', async () => {
    renderDashboard('/');
    await waitFor(() =>
      expect(screen.getByTestId('url')).toHaveTextContent(/range=30d&from=\d{4}-\d{2}-\d{2}&to=/),
    );
  });
});
