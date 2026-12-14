import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

import { Input } from '~/shared/components/ui/input';
import { useDebounce } from '~/shared/hooks/use-debounce';

/** Search (debounced, URL-bound by the caller) + filter controls + primary action. */
export function ListToolbar({
  search,
  onSearch,
  placeholder,
  filters,
  action,
}: {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  filters?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const [draft, setDraft] = useState(search);
  const debounced = useDebounce(draft);

  useEffect(() => {
    if (debounced !== search) onSearch(debounced);
    // Only push settled typing; external URL changes are reflected via `key` on remount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative w-full max-w-xs">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-9 pl-9"
        />
      </div>
      {filters}
      {action && <div className="ml-auto">{action}</div>}
    </div>
  );
}

/** Small select used in toolbars (All / value…), URL-bound by the caller. */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      className="h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <option value="">{label}: all</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
