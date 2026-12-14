import { useState } from 'react';
import { CalendarRange } from 'lucide-react';
import type { DateRange } from 'react-day-picker';

import { Button } from '~/shared/components/ui/button';
import { Calendar } from '~/shared/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '~/shared/components/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '~/shared/components/ui/toggle-group';
import { formatDayMonth } from '~/shared/lib/format';
import { cn } from '~/shared/lib/utils';

import { type DashboardRange, RANGE_PRESETS, type RangePreset } from '../constants';

// Calendar dates <-> `YYYY-MM-DD` in local time (not `toISOString()`, which shifts to UTC).
const toDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromDay = (s: string) => new Date(`${s}T00:00:00`);

/**
 * @author Hardiksinh Rajput
 * @maintainer Hardiksinh Rajput
 * @since
 * @updated 2026-12-10
 * @description Today · 7 days · 30 days · custom range (calendar), all stored in the URL.
 * The calendar edits a draft; the URL only changes on Apply, and future days are disabled.
 */
export function RangePicker({
  range,
  onPreset,
  onCustom,
}: {
  range: DashboardRange;
  onPreset: (preset: RangePreset) => void;
  onCustom: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();
  const custom = range.preset === 'custom';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={custom ? '' : range.preset}
        onValueChange={(v) => v && onPreset(v as RangePreset)}
        aria-label="Date range"
      >
        {RANGE_PRESETS.map((p) => (
          <ToggleGroupItem key={p.value} value={p.value}>
            {p.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setDraft({ from: fromDay(range.from), to: fromDay(range.to) });
        }}
      >
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className={cn(custom && 'border-primary bg-accent')}>
            <CalendarRange aria-hidden />
            {custom ? `${formatDayMonth(range.from)} to ${formatDayMonth(range.to)}` : 'Custom'}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-0">
          <Calendar
            mode="range"
            numberOfMonths={2}
            selected={draft}
            onSelect={setDraft}
            disabled={{ after: new Date() }}
            defaultMonth={draft?.from}
          />
          <div className="flex justify-end gap-2 border-t p-3">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!draft?.from}
              onClick={() => {
                if (!draft?.from) return;
                onCustom(toDay(draft.from), toDay(draft.to ?? draft.from));
                setOpen(false);
              }}
            >
              Apply
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
