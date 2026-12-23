/**
 * Location-agnostic calendar date utilities for YYYY-MM-DD strings.
 * Uses native Temporal.PlainDate when available, with pure UTC integer-day
 * arithmetic as a zero-dependency fallback (never timezone-drifting Date strings).
 */

export interface CalendarDateParts {
  year: number;
  month: number; // 1–12
  day: number; // 1–31
}

export interface MonthCalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

interface TemporalPlainDateLike {
  year: number;
  month: number;
  day: number;
  add(duration: { days?: number; months?: number }, opts?: { overflow?: 'constrain' | 'reject' }): TemporalPlainDateLike;
  toString(): string;
}

interface TemporalGlobalLike {
  Now: {
    plainDateISO(): TemporalPlainDateLike;
  };
  PlainDate: {
    from(input: string | CalendarDateParts): TemporalPlainDateLike;
  };
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function getNativeTemporal(): TemporalGlobalLike | null {
  const candidate = (globalThis as { Temporal?: TemporalGlobalLike }).Temporal;
  if (
    candidate &&
    typeof candidate.Now?.plainDateISO === 'function' &&
    typeof candidate.PlainDate?.from === 'function'
  ) {
    return candidate;
  }
  return null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function parseIsoDate(iso: string): CalendarDateParts | null {
  const match = ISO_DATE_RE.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function toUtcEpochDay(parts: CalendarDateParts): number {
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / MS_PER_DAY);
}

function fromUtcEpochDay(epochDay: number): CalendarDateParts {
  const d = new Date(epochDay * MS_PER_DAY);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getLocalTodayIso(): string {
  const temporal = getNativeTemporal();
  if (temporal) {
    return temporal.Now.plainDateISO().toString();
  }
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const temporal = getNativeTemporal();
  if (temporal) {
    try {
      return temporal.PlainDate.from(iso).add({ days: deltaDays }).toString();
    } catch {
      // Fall through to UTC math
    }
  }
  const parts = parseIsoDate(iso);
  if (!parts) return getLocalTodayIso();
  const next = fromUtcEpochDay(toUtcEpochDay(parts) + deltaDays);
  return toIso(next.year, next.month, next.day);
}

export function addMonthsIso(iso: string, deltaMonths: number): string {
  const temporal = getNativeTemporal();
  if (temporal) {
    try {
      return temporal.PlainDate.from(iso)
        .add({ months: deltaMonths }, { overflow: 'constrain' })
        .toString();
    } catch {
      // Fall through to UTC math
    }
  }
  const parts = parseIsoDate(iso);
  if (!parts) return getLocalTodayIso();
  const totalMonths = parts.year * 12 + (parts.month - 1) + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12 + 1;
  const clampedDay = Math.min(parts.day, daysInMonth(targetYear, targetMonth));
  return toIso(targetYear, targetMonth, clampedDay);
}

export function diffDaysInclusive(startIso: string, endIso: string): number {
  const a = parseIsoDate(startIso);
  const b = parseIsoDate(endIso);
  if (!a || !b) return 1;
  return Math.max(1, Math.abs(toUtcEpochDay(b) - toUtcEpochDay(a)) + 1);
}

export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + deltaMonths;
  return {
    year: Math.floor(total / 12),
    month: ((total % 12) + 12) % 12 + 1,
  };
}

export function getMonthCalendarCells(year: number, month: number): MonthCalendarCell[] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0 = Sun
  const totalInCurrent = daysInMonth(year, month);
  const prev = shiftYearMonth(year, month, -1);
  const next = shiftYearMonth(year, month, 1);
  const totalInPrev = daysInMonth(prev.year, prev.month);

  const cells: MonthCalendarCell[] = [];

  for (let i = firstWeekday - 1; i >= 0; i--) {
    const day = totalInPrev - i;
    cells.push({ iso: toIso(prev.year, prev.month, day), day, inCurrentMonth: false });
  }

  for (let day = 1; day <= totalInCurrent; day++) {
    cells.push({ iso: toIso(year, month, day), day, inCurrentMonth: true });
  }

  const targetCount = cells.length <= 35 ? 35 : 42;
  let nextDay = 1;
  while (cells.length < targetCount) {
    cells.push({ iso: toIso(next.year, next.month, nextDay), day: nextDay, inCurrentMonth: false });
    nextDay++;
  }

  return cells;
}

const MONTH_SHORT_FMT = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const MONTH_LONG_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatPartShortMonthDay(parts: CalendarDateParts, includeYear: boolean): string {
  const ref = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const mon = MONTH_SHORT_FMT.format(ref);
  return includeYear ? `${mon} ${parts.day}, ${parts.year}` : `${mon} ${parts.day}`;
}

export function formatMonthYear(year: number, month: number): string {
  return MONTH_LONG_FMT.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatCompactRange(startIso: string, endIso: string): string {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return startIso;

  if (startIso === endIso) {
    return formatPartShortMonthDay(start, false);
  }
  if (start.year !== end.year) {
    return `${formatPartShortMonthDay(start, true)} – ${formatPartShortMonthDay(end, true)}`;
  }
  if (start.month === end.month) {
    const mon = MONTH_SHORT_FMT.format(new Date(Date.UTC(start.year, start.month - 1, 1)));
    return `${mon} ${start.day} – ${end.day}`;
  }
  return `${formatPartShortMonthDay(start, false)} – ${formatPartShortMonthDay(end, false)}`;
}

export function formatFullRangeLabel(startIso: string, endIso: string): string {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return startIso;

  const span = diffDaysInclusive(startIso, endIso);
  const unit = span === 1 ? 'day' : 'days';

  if (startIso === endIso) {
    return `${formatPartShortMonthDay(start, true)} (1 day)`;
  }
  if (start.year !== end.year) {
    return `${formatPartShortMonthDay(start, true)} – ${formatPartShortMonthDay(end, true)} (${span} ${unit})`;
  }
  if (start.month === end.month) {
    const mon = MONTH_SHORT_FMT.format(new Date(Date.UTC(start.year, start.month - 1, 1)));
    return `${mon} ${start.day} – ${end.day}, ${end.year} (${span} ${unit})`;
  }
  return `${formatPartShortMonthDay(start, false)} – ${formatPartShortMonthDay(end, true)} (${span} ${unit})`;
}
