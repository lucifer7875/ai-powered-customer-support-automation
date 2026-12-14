import { fireEvent, render, screen } from '@testing-library/react';
import { Inbox } from 'lucide-react';

import { DataTable } from './data-table';

const props = {
  columns: [{ id: 'name', name: 'Name', selector: (r: { id: string; name: string }) => r.name }],
  total: 1,
  page: 1,
  pageSize: 10,
  onPageChange: () => {},
  onPageSizeChange: () => {},
  empty: { icon: Inbox, title: 'Nothing yet', description: 'Add one.' },
};

describe('data-table', () => {
  it('should show the error state with a retry instead of the empty state when the query fails', () => {
    const onRetry = vi.fn();
    render(<DataTable {...props} rows={[]} error={new Error('boom')} onRetry={onRetry} />);

    expect(screen.getByText("Couldn't load this list")).toBeInTheDocument();
    expect(screen.queryByText('Nothing yet')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('should keep showing rows when a refetch fails', () => {
    render(<DataTable {...props} rows={[{ id: '1', name: 'Asha' }]} error={new Error('boom')} />);

    expect(screen.getByText('Asha')).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load this list")).not.toBeInTheDocument();
  });

  it('should show the empty state when there is no error', () => {
    render(<DataTable {...props} rows={[]} />);

    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
  });
});
