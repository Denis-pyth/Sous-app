import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addDaysIso,
  addMonthsIso,
  diffDaysInclusive,
  formatCompactRange,
  formatMonthYear,
  getLocalTodayIso,
  getMonthCalendarCells,
  parseIsoDate,
  shiftYearMonth,
} from '../lib/calendarDate';

export type DateRangePresetId = '3d' | '7d' | '14d' | '30d' | '90d' | '180d' | 'custom';

export interface DateRangeValue {
  startDate: string;
  endDate: string;
  presetId: DateRangePresetId;
}

export interface DateRangePresetMeta {
  id: Exclude<DateRangePresetId, 'custom'>;
  label: string;
  shortLabel: string;
}

export const PRESET_META: DateRangePresetMeta[] = [
  { id: '3d', label: 'Last 3 days', shortLabel: '3 days' },
  { id: '7d', label: 'Last 7 days', shortLabel: '7 days' },
  { id: '14d', label: 'Last 14 days', shortLabel: '14 days' },
  { id: '30d', label: 'Last 30 days', shortLabel: '30 days' },
  { id: '90d', label: 'Last 3 months', shortLabel: '3 months' },
  { id: '180d', label: 'Last 6 months', shortLabel: '6 months' },
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export function createPresetRange(
  presetId: Exclude<DateRangePresetId, 'custom'>,
  todayIso: string = getLocalTodayIso()
): DateRangeValue {
  switch (presetId) {
    case '3d':
      return { startDate: addDaysIso(todayIso, -2), endDate: todayIso, presetId };
    case '7d':
      return { startDate: addDaysIso(todayIso, -6), endDate: todayIso, presetId };
    case '14d':
      return { startDate: addDaysIso(todayIso, -13), endDate: todayIso, presetId };
    case '30d':
      return { startDate: addDaysIso(todayIso, -29), endDate: todayIso, presetId };
    case '90d':
      return { startDate: addMonthsIso(todayIso, -3), endDate: todayIso, presetId };
    case '180d':
      return { startDate: addMonthsIso(todayIso, -6), endDate: todayIso, presetId };
  }
}

function matchPresetForRollingDays(days: number): DateRangePresetId {
  if (days === 3) return '3d';
  if (days === 7) return '7d';
  if (days === 14) return '14d';
  if (days === 30) return '30d';
  return 'custom';
}

interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
  activeDates?: Set<string>;
}

export function DateRangePicker({ value, onChange, activeDates }: DateRangePickerProps) {
  const rawId = useId();
  const popoverId = `sekh-range-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(value.startDate);
  const [draftEnd, setDraftEnd] = useState<string | null>(value.endDate);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [daysInput, setDaysInput] = useState(() =>
    String(diffDaysInclusive(value.startDate, value.endDate))
  );

  const todayIso = getLocalTodayIso();
  const todayParts = parseIsoDate(todayIso) ?? { year: 2026, month: 1, day: 1 };

  const [viewMonth, setViewMonth] = useState(() => {
    const endParts = parseIsoDate(value.endDate) ?? todayParts;
    return { year: endParts.year, month: endParts.month };
  });

  // Sync open state & draft values with native Popover API toggle events
  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    const handleToggle = (event: Event) => {
      const nextOpen = (event as Event & { newState?: string }).newState === 'open';
      setIsOpen(nextOpen);
      if (nextOpen) {
        setDraftStart(value.startDate);
        setDraftEnd(value.endDate);
        setHoverDate(null);
        setDaysInput(String(diffDaysInclusive(value.startDate, value.endDate)));
        const endParts = parseIsoDate(value.endDate) ?? todayParts;
        setViewMonth({ year: endParts.year, month: endParts.month });
      }
    };

    el.addEventListener('toggle', handleToggle);
    return () => el.removeEventListener('toggle', handleToggle);
  }, [value.startDate, value.endDate, todayParts.year, todayParts.month]);

  const closePopover = () => {
    popoverRef.current?.hidePopover?.();
  };

  const handlePresetClick = (presetId: Exclude<DateRangePresetId, 'custom'>) => {
    onChange(createPresetRange(presetId, getLocalTodayIso()));
    closePopover();
  };

  const handleRollingDaysSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.floor(Number(daysInput));
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const clamped = Math.min(365, parsed);
    const today = getLocalTodayIso();
    onChange({
      startDate: addDaysIso(today, -(clamped - 1)),
      endDate: today,
      presetId: matchPresetForRollingDays(clamped),
    });
    closePopover();
  };

  const handleDayClick = (iso: string) => {
    if (iso > todayIso) return;
    if (!draftEnd) {
      const [start, end] = iso < draftStart ? [iso, draftStart] : [draftStart, iso];
      setDraftStart(start);
      setDraftEnd(end);
      setDaysInput(String(diffDaysInclusive(start, end)));
      setHoverDate(null);
    } else {
      setDraftStart(iso);
      setDraftEnd(null);
      setHoverDate(iso);
    }
  };

  const handleApplyCustom = () => {
    const start = draftStart;
    const end = draftEnd ?? draftStart;
    const [sortedStart, sortedEnd] = start <= end ? [start, end] : [end, start];
    onChange({
      startDate: sortedStart,
      endDate: sortedEnd,
      presetId: 'custom',
    });
    closePopover();
  };

  const cells = useMemo(
    () => getMonthCalendarCells(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month]
  );

  const isViewingCurrentMonth =
    viewMonth.year > todayParts.year ||
    (viewMonth.year === todayParts.year && viewMonth.month >= todayParts.month);

  // Determine preview range while hovering between 1st and 2nd click
  const previewStart = (() => {
    if (draftEnd) return draftStart <= draftEnd ? draftStart : draftEnd;
    if (hoverDate && hoverDate < draftStart) return hoverDate;
    return draftStart;
  })();

  const previewEnd = (() => {
    if (draftEnd) return draftStart <= draftEnd ? draftEnd : draftStart;
    if (hoverDate) return hoverDate > draftStart ? hoverDate : draftStart;
    return draftStart;
  })();

  const activePresetMeta =
    value.presetId !== 'custom' ? PRESET_META.find((p) => p.id === value.presetId) : null;
  const activeCompact = formatCompactRange(value.startDate, value.endDate);
  const activeSpanDays = diffDaysInclusive(value.startDate, value.endDate);

  const primaryLabel = activePresetMeta ? activePresetMeta.label : activeCompact;
  const secondaryLabel = activePresetMeta
    ? activeCompact
    : `${activeSpanDays} ${activeSpanDays === 1 ? 'day' : 'days'}`;

  const draftSpan = draftEnd
    ? diffDaysInclusive(previewStart, previewEnd)
    : null;

  const default7d = createPresetRange('7d', todayIso);
  const canResetToDefault =
    value.presetId !== '7d' ||
    !draftEnd ||
    draftStart !== default7d.startDate ||
    draftEnd !== default7d.endDate;

  const handleReset = () => {
    onChange(createPresetRange('7d', getLocalTodayIso()));
    closePopover();
  };

  return (
    <div className="inline-flex">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        {...({ popovertarget: popoverId } as Record<string, string>)}
        className="h-9 inline-flex items-center gap-2 px-3 rounded-[8px] bg-surface hover:bg-surface-2/60 border border-line text-[12.5px] text-ink transition-colors cursor-pointer whitespace-nowrap"
      >
        <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
        <span className="font-semibold">{primaryLabel}</span>
        <span className="text-ink-muted sekh-tabular hidden sm:inline">· {secondaryLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-ink-muted shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <div
        ref={popoverRef}
        id={popoverId}
        {...({ popover: 'auto' } as Record<string, string>)}
        className="sekh-range-popover"
      >
        <div className="flex flex-col sm:flex-row sm:w-[468px]">
          {/* Left: Quick range buttons */}
          <div className="sm:w-[152px] shrink-0 p-2.5 sm:pt-3.5 border-b sm:border-b-0 sm:border-r border-line bg-sidebar/40">
            <div className="grid grid-cols-2 sm:grid-cols-1 gap-1">
              {PRESET_META.map((preset) => {
                const selected = value.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetClick(preset.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-[6px] text-[12.5px] transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-accent-bg text-accent font-semibold'
                        : 'text-ink-secondary hover:bg-surface-2 hover:text-ink font-medium'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Rolling days + Interactive calendar */}
          <div className="flex-1 min-w-0 p-3.5 space-y-3">
            {/* Rolling Last N days input */}
            <form
              onSubmit={handleRollingDaysSubmit}
              className="flex items-center justify-between gap-2 pb-3 border-b border-line-subtle"
            >
              <label
                htmlFor={`${popoverId}-days`}
                className="flex items-center gap-2 text-[12.5px] text-ink-secondary"
              >
                <span>Last</span>
                <input
                  id={`${popoverId}-days`}
                  type="number"
                  min={1}
                  max={365}
                  inputMode="numeric"
                  value={daysInput}
                  onChange={(e) => setDaysInput(e.target.value)}
                  className="w-16 h-7 px-2 rounded-[6px] bg-canvas border border-line text-[12.5px] text-ink sekh-tabular text-center focus:border-accent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span>days</span>
              </label>
              <button
                type="submit"
                className="h-7 px-2.5 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12px] font-medium text-ink transition-colors cursor-pointer"
              >
                Set
              </button>
            </form>

            {/* Month navigation */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth((prev) => shiftYearMonth(prev.year, prev.month, -1))
                }
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink-secondary hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="text-[13px] font-semibold text-ink">
                {formatMonthYear(viewMonth.year, viewMonth.month)}
              </span>
              <button
                type="button"
                aria-label="Next month"
                disabled={isViewingCurrentMonth}
                onClick={() =>
                  setViewMonth((prev) => shiftYearMonth(prev.year, prev.month, 1))
                }
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-ink-secondary hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 text-center">
              {WEEKDAYS.map((day) => (
                <span
                  key={day}
                  className="text-[11px] font-medium text-ink-muted py-1 select-none"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Day grid */}
            <div
              className="grid grid-cols-7 gap-y-1"
              onMouseLeave={() => setHoverDate(null)}
            >
              {cells.map((cell) => {
                const isFuture = cell.iso > todayIso;
                const isToday = cell.iso === todayIso;
                const isStart = cell.iso === previewStart;
                const isEnd = cell.iso === previewEnd;
                const isEndpoint = isStart || isEnd;
                const isInRange =
                  cell.iso > previewStart && cell.iso < previewEnd;
                const hasEntry = Boolean(activeDates?.has(cell.iso));

                let bgClass = '';
                if (isInRange) {
                  bgClass = 'bg-accent-bg';
                } else if (isStart && !isEnd) {
                  bgClass = 'bg-[linear-gradient(to_right,transparent_50%,var(--accent-bg)_50%)]';
                } else if (isEnd && !isStart) {
                  bgClass = 'bg-[linear-gradient(to_left,transparent_50%,var(--accent-bg)_50%)]';
                }

                return (
                  <div
                    key={cell.iso}
                    className={`flex items-center justify-center ${
                      previewStart !== previewEnd ? bgClass : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isFuture}
                      aria-label={cell.iso}
                      aria-pressed={isEndpoint}
                      onMouseEnter={() => {
                        if (!draftEnd && !isFuture) setHoverDate(cell.iso);
                      }}
                      onClick={() => handleDayClick(cell.iso)}
                      className={`relative w-8 h-8 rounded-[7px] flex flex-col items-center justify-center text-[12.5px] sekh-tabular transition-colors ${
                        isFuture
                          ? 'opacity-35 cursor-not-allowed text-ink-muted'
                          : isEndpoint
                          ? 'bg-cta-bg text-cta-fg font-semibold cursor-pointer'
                          : isInRange
                          ? 'text-ink font-medium hover:bg-accent-border/60 cursor-pointer'
                          : cell.inCurrentMonth
                          ? 'text-ink hover:bg-surface-2 cursor-pointer'
                          : 'text-ink-muted/60 hover:bg-surface-2 cursor-pointer'
                      } ${isToday && !isEndpoint ? 'ring-1 ring-inset ring-accent/50' : ''}`}
                    >
                      <span className="leading-none">{cell.day}</span>
                      {hasEntry && (
                        <span
                          aria-hidden="true"
                          className={`absolute bottom-[3px] w-1 h-1 rounded-full ${
                            isEndpoint ? 'bg-cta-fg' : 'bg-accent'
                          }`}
                        />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Footer readout + actions */}
            <div className="pt-3 border-t border-line-subtle flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-ink sekh-tabular truncate">
                  {draftEnd
                    ? `${formatCompactRange(previewStart, previewEnd)} (${draftSpan}d)`
                    : 'Select end date'}
                </p>
                {activeDates && activeDates.size > 0 && (
                  <p className="flex items-center gap-1.5 text-[11px] text-ink-muted mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
                    <span>Entry logged</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {canResetToDefault && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="h-8 px-2.5 rounded-[6px] text-[12px] font-medium text-ink-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={closePopover}
                  className="h-8 px-2.5 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12px] font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyCustom}
                  className="h-8 px-3 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12px] font-semibold transition-colors cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
