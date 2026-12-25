import { useState, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FileBarChart2,
  Copy,
  Check,
  Download,
  Loader2,
  Pencil,
  AlertCircle,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import { MarkdownDocument } from '../components/MarkdownDocument';
import { InlineNotice } from '../components/InlineNotice';
import {
  DateRangePicker,
  createPresetRange,
  type DateRangeValue,
} from '../components/DateRangePicker';
import {
  diffDaysInclusive,
  formatCompactRange,
  formatFullRangeLabel,
  getLocalTodayIso,
} from '../lib/calendarDate';
import {
  exportAsMarkdown,
  exportAsPdf,
  exportAsWordDoc,
} from '../lib/exportDocument';
import type {
  ReviewTimeframe,
  ReviewFormat,
  GenerateReviewResponse,
  WorkLogDTO,
} from '../features/journal/types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function mapPresetToTimeframe(presetId: DateRangeValue['presetId']): ReviewTimeframe {
  switch (presetId) {
    case '7d':
      return '1_week';
    case '30d':
      return '1_month';
    case '90d':
      return '3_months';
    case '180d':
      return '6_months';
    default:
      return 'custom';
  }
}

const REPORT_FORMATS: {
  id: ReviewFormat;
  label: string;
  description: string;
  includes: string[];
}[] = [
  {
    id: 'executive_appraisal',
    label: 'Performance review',
    description:
      'A clear summary of key contributions, challenges resolved, and documented impact for self-evaluations and manager reviews.',
    includes: [
      'Executive summary grounded in your entries',
      'Key achievements and contributions',
      'Challenges resolved and solutions',
      'Next steps and focus areas',
    ],
  },
  {
    id: 'promotion_packet',
    label: 'Promotion packet',
    description:
      'An evidence-backed dossier demonstrating ownership, consistency, and scope across the selected period.',
    includes: [
      'High-level readiness summary',
      'Documented ownership and impact themes',
      'Complex obstacles resolved from your record',
      'Ready to paste into promotion docs',
    ],
  },
  {
    id: 'resume_brag_sheet',
    label: 'Resume achievements',
    description:
      'Action-oriented achievement bullets distilled strictly from your logged work — zero invented numbers or filler.',
    includes: [
      'Concise bullet points for resumes & LinkedIn',
      'Grouped by contribution area',
      'Grounded strictly in logged deliverables',
      'Copyable Markdown output',
    ],
  },
  {
    id: 'standup_summary',
    label: 'Standup summary',
    description:
      'A rolled-up status digest combining completed deliverables, active obstacles, and upcoming priorities.',
    includes: [
      'Completed work roll-up',
      'Active or resolved blockers',
      'Upcoming next steps',
      'Clean Markdown for Slack, email, or Notion',
    ],
  },
  {
    id: 'activity_overview',
    label: 'Activity overview',
    description:
      'A neutral chronological overview of where your time and effort went across the selected reporting window.',
    includes: [
      'Period-level activity summary',
      'Breakdown of logged deliverables',
      'Follow-up items captured',
      'Exportable Markdown archive',
    ],
  },
];

// Evidence-only local fallback (never invents unlogged achievements or skills)
function buildGroundedLocalReport(
  logs: WorkLogDTO[],
  timeframe: ReviewTimeframe,
  formatLabel: string,
  rangeLabel: string,
  startDate: string,
  endDate: string
): GenerateReviewResponse {
  const wins = logs.flatMap((l) => l.accomplishments || []).filter(Boolean);
  const blockers = logs.flatMap((l) => l.blockers || []).filter(Boolean);
  const nextSteps = logs.flatMap((l) => (l.nextSteps || []).map((n) => n.title)).filter(Boolean);

  const executiveSummary = `Compiled directly from ${logs.length} documented journal ${
    logs.length === 1 ? 'entry' : 'entries'
  } covering ${rangeLabel}, containing ${wins.length} recorded ${
    wins.length === 1 ? 'accomplishment' : 'accomplishments'
  }${blockers.length > 0 ? ` and ${blockers.length} documented obstacles` : ''}.`;

  const impactBreakdown = [
    ...(wins.length > 0 ? [{ category: 'Key achievements & contributions', highlights: wins }] : []),
    ...(blockers.length > 0
      ? [{ category: 'Challenges & solutions logged', highlights: blockers }]
      : []),
    ...(nextSteps.length > 0
      ? [{ category: 'Next steps & development areas', highlights: nextSteps.slice(0, 10) }]
      : []),
  ];

  const markdownSections = [
    `# ${formatLabel} (${rangeLabel})`,
    '',
    '## Executive Summary',
    executiveSummary,
    '',
    ...impactBreakdown.flatMap((area) => [
      `## ${area.category}`,
      ...area.highlights.map((item) => `- ${item}`),
      '',
    ]),
    '---',
    '*Compiled from documented SEKH Work Journal evidence.*',
  ].join('\n');

  return {
    timeframe,
    totalLogsAnalyzed: logs.length,
    executiveSummary,
    impactBreakdown,
    skillsDemonstrated: [],
    fullMarkdown: markdownSections,
    startDate,
    endDate,
    rangeLabel,
  };
}

export function Reports() {
  const { logs } = useWorkJournal();
  const [range, setRange] = useState<DateRangeValue>(() => createPresetRange('7d'));
  const [format, setFormat] = useState<ReviewFormat>('executive_appraisal');
  const [isGenerating, setIsGenerating] = useState(false);
  const [report, setReport] = useState<GenerateReviewResponse | null>(null);
  const [editedMarkdown, setEditedMarkdown] = useState('');
  const [isEditingMarkdown, setIsEditingMarkdown] = useState(false);
  const [usedLocalFallback, setUsedLocalFallback] = useState(false);
  const [rateLimitNotice, setRateLimitNotice] = useState<{
    message: string;
    requiresAuth: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const activeFormat = REPORT_FORMATS.find((f) => f.id === format) || REPORT_FORMATS[0];
  const timeframe = mapPresetToTimeframe(range.presetId);
  const spanDays = diffDaysInclusive(range.startDate, range.endDate);
  const compactRange = formatCompactRange(range.startDate, range.endDate);
  const rangeLabel = formatFullRangeLabel(range.startDate, range.endDate);
  const windowTitlePrefix =
    range.presetId === '90d'
      ? '3-Month'
      : range.presetId === '180d'
      ? '6-Month'
      : `${spanDays}-Day`;

  const activeDates = useMemo(
    () => new Set(logs.map((l) => l.logDate).filter(Boolean)),
    [logs]
  );

  const filteredLogs = useMemo(
    () =>
      logs.filter(
        (log) =>
          Boolean(log.logDate) &&
          log.logDate >= range.startDate &&
          log.logDate <= range.endDate
      ),
    [logs, range.startDate, range.endDate]
  );

  const handleRangeChange = (next: DateRangeValue) => {
    setRange(next);
    setReport(null);
    setEditedMarkdown('');
    setIsEditingMarkdown(false);
    setUsedLocalFallback(false);
    setRateLimitNotice(null);
  };

  const handleExpandToAllLogs = () => {
    const validDates = logs
      .map((l) => l.logDate)
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort();
    if (validDates.length === 0) return;
    const today = getLocalTodayIso();
    const earliest = validDates[0];
    const latest = validDates[validDates.length - 1];
    handleRangeChange({
      startDate: earliest,
      endDate: latest > today ? latest : today,
      presetId: 'custom',
    });
  };

  const totalAccomplishments = filteredLogs.reduce(
    (sum, l) => sum + (l.accomplishments?.length || 0),
    0
  );
  const voiceCount = filteredLogs.filter((l) => l.source === 'voice').length;
  const textCount = filteredLogs.length - voiceCount;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = REPORT_FORMATS.findIndex((f) => f.id === format);
    if (currentIndex === -1) return;
    let nextIndex = currentIndex;
    if (e.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % REPORT_FORMATS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + REPORT_FORMATS.length) % REPORT_FORMATS.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = REPORT_FORMATS.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    setFormat(REPORT_FORMATS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setUsedLocalFallback(false);
    setRateLimitNotice(null);
    setIsEditingMarkdown(false);

    try {
      const response = await fetch(`${API_BASE_URL}/api/work-logs/generate-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          timeframe,
          format,
          startDate: range.startDate,
          endDate: range.endDate,
          rangeLabel,
          logs: filteredLogs,
        }),
      }).catch(() => null);

      if (response && response.ok) {
        const data: GenerateReviewResponse = await response.json();
        setReport(data);
        setEditedMarkdown(data.fullMarkdown);
        return;
      }

      if (response && response.status === 429) {
        const errData = await response.json().catch(() => ({}));
        setRateLimitNotice({
          message:
            errData.error ||
            "You've reached the free guest limit for today. Sign in free to unlock higher limits and cloud sync.",
          requiresAuth: Boolean(errData.requiresAuth),
        });
      } else {
        setUsedLocalFallback(true);
      }

      const local = buildGroundedLocalReport(
        filteredLogs,
        timeframe,
        activeFormat.label,
        rangeLabel,
        range.startDate,
        range.endDate
      );
      setReport(local);
      setEditedMarkdown(local.fullMarkdown);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    const content = editedMarkdown || report?.fullMarkdown;
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const reportPeriodText = report?.rangeLabel || rangeLabel;
  const exportFileStem = `sekh-${format}-${range.startDate}-to-${range.endDate}`;

  const handleExportPdf = () => {
    const content = editedMarkdown || report?.fullMarkdown;
    if (!content) return;
    exportAsPdf({
      title: `${windowTitlePrefix} ${activeFormat.label}`,
      subtitle: `${reportPeriodText} · Based on ${report?.totalLogsAnalyzed ?? filteredLogs.length} documented entries`,
      markdown: content,
    });
  };

  const handleExportWord = () => {
    const content = editedMarkdown || report?.fullMarkdown;
    if (!content) return;
    exportAsWordDoc({
      filename: `${exportFileStem}.doc`,
      title: `${windowTitlePrefix} ${activeFormat.label}`,
      subtitle: `${reportPeriodText} · Based on ${report?.totalLogsAnalyzed ?? filteredLogs.length} documented entries`,
      markdown: content,
    });
  };

  const handleDownloadMarkdown = () => {
    const content = editedMarkdown || report?.fullMarkdown;
    if (!content) return;
    exportAsMarkdown(`${exportFileStem}.md`, content);
  };

  return (
    <div className="max-w-[1044px] mx-auto px-4 sm:px-8 py-6 lg:py-8 space-y-6">
      {/* Header: Reports + Reporting Window Picker + Primary Generate */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">
          Reports
        </h1>

        <div className="flex flex-wrap items-center gap-2.5">
          <DateRangePicker
            value={range}
            onChange={handleRangeChange}
            activeDates={activeDates}
          />

          {range.presetId !== '7d' && (
            <button
              type="button"
              onClick={() => handleRangeChange(createPresetRange('7d'))}
              title="Reset to Last 7 days"
              className="h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-[8px] border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating || filteredLogs.length === 0}
            className="h-9 inline-flex items-center justify-center gap-2 px-4 rounded-[8px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[13px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Generating…</span>
              </>
            ) : (
              <span>Generate</span>
            )}
          </button>
        </div>
      </header>

      {/* Clean Underline Tabs (NO pill boxes) */}
      <div
        role="tablist"
        aria-label="Report format"
        onKeyDown={handleTabKeyDown}
        className="flex items-center gap-6 border-b border-line overflow-x-auto no-scrollbar"
      >
        {REPORT_FORMATS.map((item, idx) => {
          const active = item.id === format;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setFormat(item.id)}
              className={`relative pb-3 text-[13.5px] whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'text-ink font-semibold after:content-[""] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-accent'
                  : 'text-ink-muted hover:text-ink font-medium'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 65% / 35% Split: Document View + Quiet Source Grounding */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Document View (65%) */}
        <section className="lg:col-span-8 min-w-0">
          {!report ? (
            <div className="rounded-[10px] bg-surface border border-line p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-[10px] bg-accent-bg border border-accent-border text-accent flex items-center justify-center shrink-0">
                  <FileBarChart2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-ink">
                    {windowTitlePrefix} {activeFormat.label}
                  </h2>
                  <p className="text-[14px] text-ink-secondary leading-relaxed max-w-[58ch]">
                    {activeFormat.description}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-line-subtle flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-ink-muted">
                  {filteredLogs.length > 0 ? (
                    <>
                      Ready to generate from{' '}
                      <span className="sekh-tabular font-medium text-ink">{filteredLogs.length}</span>{' '}
                      {filteredLogs.length === 1 ? 'entry' : 'entries'} (
                      <span className="sekh-tabular text-ink-secondary">{rangeLabel}</span>).
                    </>
                  ) : logs.length > 0 ? (
                    <>
                      No entries logged for{' '}
                      <span className="sekh-tabular text-ink-secondary">{rangeLabel}</span>.
                    </>
                  ) : (
                    'No journal entries yet.'
                  )}
                </p>

                {filteredLogs.length === 0 ? (
                  logs.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={handleExpandToAllLogs}
                        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline cursor-pointer"
                      >
                        <span>Use all {logs.length} logged entries</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <Link
                        to="/capture?mode=write"
                        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink hover:underline"
                      >
                        <span>Log an entry</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <Link
                      to="/capture?mode=write"
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline"
                    >
                      <span>Capture your first entry</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline cursor-pointer disabled:opacity-40"
                  >
                    <span>Generate now</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-[10px] bg-surface border border-line overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-line bg-sidebar/40">
                <div>
                  <h2 className="text-[15px] font-semibold text-ink">
                    {windowTitlePrefix} {activeFormat.label}
                  </h2>
                  <p className="sekh-tabular text-[12px] text-ink-muted mt-0.5">
                    {reportPeriodText} · {report.totalLogsAnalyzed} entries analyzed
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsEditingMarkdown((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border text-[12px] font-medium transition-colors cursor-pointer ${
                      isEditingMarkdown
                        ? 'bg-accent-bg border-accent-border text-accent'
                        : 'border-line bg-surface hover:bg-surface-2 text-ink'
                    }`}
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>{isEditingMarkdown ? 'Preview' : 'Edit'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12px] font-medium text-ink transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3 h-3 text-accent" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportWord}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12px] font-medium text-ink transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                    <span>.doc</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-line bg-surface hover:bg-surface-2 text-[12px] font-medium text-ink transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                    <span>.md</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-cta-bg hover:bg-accent-hover text-cta-fg text-[12px] font-semibold transition-colors cursor-pointer"
                  >
                    <Download className="w-3 h-3" aria-hidden="true" />
                    <span>Export PDF</span>
                  </button>
                </div>
              </div>

              {rateLimitNotice && (
                <div className="px-5 pt-4">
                  <InlineNotice
                    tone="error"
                    message={`${rateLimitNotice.message} Showing an offline summary from your local entries below.`}
                    onDismiss={() => setRateLimitNotice(null)}
                    action={
                      rateLimitNotice.requiresAuth ? (
                        <Link
                          to="/auth"
                          className="text-[12px] font-semibold text-accent hover:underline whitespace-nowrap"
                        >
                          Sign in free →
                        </Link>
                      ) : undefined
                    }
                  />
                </div>
              )}

              {usedLocalFallback && (
                <div className="px-5 py-2.5 bg-surface-2/60 border-b border-line flex items-center gap-2 text-[12.5px] text-ink-secondary">
                  <AlertCircle className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                  <span>
                    Generated offline directly from your local journal entries (server unavailable).
                  </span>
                </div>
              )}

              <div className="p-6">
                {isEditingMarkdown ? (
                  <div className="space-y-2">
                    <label
                      htmlFor="report-markdown-editor"
                      className="text-[12.5px] font-medium text-ink-secondary"
                    >
                      Edit report Markdown
                    </label>
                    <textarea
                      id="report-markdown-editor"
                      value={editedMarkdown}
                      onChange={(e) => setEditedMarkdown(e.target.value)}
                      rows={16}
                      className="w-full rounded-[8px] bg-canvas border border-line p-3.5 text-[13.5px] leading-relaxed text-ink focus:border-accent resize-y"
                    />
                  </div>
                ) : (
                  <div className="max-w-[65ch]">
                    <MarkdownDocument content={editedMarkdown || report.fullMarkdown} />
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right: Quiet Source Grounding Metadata (35%) */}
        <aside className="lg:col-span-4 min-w-0 space-y-5 lg:sticky lg:top-6">
          <div className="rounded-[10px] bg-surface border border-line p-5 space-y-4">
            <h3 className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
              Source Grounding
            </h3>

            <dl className="divide-y divide-line-subtle text-[13px]">
              <div className="flex items-center justify-between py-2.5 first:pt-0 gap-3">
                <dt className="text-ink-secondary shrink-0">Reporting window</dt>
                <dd className="sekh-tabular font-medium text-ink text-right">
                  {compactRange} ({spanDays}d)
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-ink-secondary">Entries analyzed</dt>
                <dd className="sekh-tabular font-medium text-ink">{filteredLogs.length}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-ink-secondary">Accomplishments</dt>
                <dd className="sekh-tabular font-medium text-ink">{totalAccomplishments}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5 last:pb-0">
                <dt className="text-ink-secondary">Voice / Text split</dt>
                <dd className="sekh-tabular font-medium text-ink">
                  {voiceCount} / {textCount}
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-line-subtle space-y-2">
              <p className="text-[12px] font-medium text-ink">What&apos;s included</p>
              <ul className="space-y-1.5 list-disc pl-4 text-[12.5px] text-ink-secondary leading-relaxed">
                {activeFormat.includes.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>

            <p className="text-[11.5px] text-ink-muted pt-3 border-t border-line-subtle leading-relaxed">
              Every claim traces directly to logged Work Journal entries. Unlogged metrics are never fabricated.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
