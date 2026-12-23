import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileBarChart2,
  CheckCircle2,
  ArrowRight,
  Copy,
  Check,
  Download,
  Loader2,
  Pencil,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';
import { useWorkJournal } from '../features/journal/useWorkJournal';
import type {
  ReviewTimeframe,
  ReviewFormat,
  GenerateReviewResponse,
  WorkLogDTO,
} from '../features/journal/types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const TIMEFRAME_OPTIONS: { value: ReviewTimeframe; label: string; short: string }[] = [
  { value: '1_month', label: 'Last 1 month', short: '1 Month' },
  { value: '3_months', label: 'Last 3 months', short: '3 Months' },
  { value: '6_months', label: 'Last 6 months', short: '6 Months' },
];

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
      'A clear summary of your key contributions, challenges resolved, and documented impact for self-evaluations and manager reviews.',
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
      'An evidence-backed dossier demonstrating ownership, consistency, and measurable scope across the selected period.',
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
      'Action-oriented achievement bullets distilled strictly from your logged work — zero invented numbers or generic filler.',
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
      'A rolled-up status digest combining completed deliverables, active obstacles, and upcoming priorities for team or client updates.',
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
  formatLabel: string
): GenerateReviewResponse {
  const wins = logs.flatMap((l) => l.accomplishments || []).filter(Boolean);
  const blockers = logs.flatMap((l) => l.blockers || []).filter(Boolean);
  const nextSteps = logs.flatMap((l) => (l.nextSteps || []).map((n) => n.title)).filter(Boolean);

  const periodLabel =
    timeframe === '1_month'
      ? 'Past 1 month'
      : timeframe === '3_months'
      ? 'Past 3 months'
      : 'Past 6 months';

  const executiveSummary = `Compiled directly from ${logs.length} documented journal ${
    logs.length === 1 ? 'entry' : 'entries'
  } over the ${periodLabel.toLowerCase()}, containing ${wins.length} recorded ${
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
    `# ${formatLabel} (${periodLabel})`,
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
  };
}

export function Reports() {
  const { logs } = useWorkJournal();
  const [timeframe, setTimeframe] = useState<ReviewTimeframe>('3_months');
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

  const activeFormat = REPORT_FORMATS.find((f) => f.id === format) || REPORT_FORMATS[0];
  const activeTimeframe =
    TIMEFRAME_OPTIONS.find((t) => t.value === timeframe) || TIMEFRAME_OPTIONS[1];

  const filteredLogs = logs.filter((log) => {
    const logTime = new Date(`${log.logDate}T00:00:00`).getTime();
    const daysDiff = (Date.now() - logTime) / (1000 * 3600 * 24);
    if (timeframe === '1_month') return daysDiff <= 31;
    if (timeframe === '3_months') return daysDiff <= 92;
    if (timeframe === '6_months') return daysDiff <= 184;
    return true;
  });

  const totalAccomplishments = filteredLogs.reduce(
    (sum, l) => sum + (l.accomplishments?.length || 0),
    0
  );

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

      const local = buildGroundedLocalReport(filteredLogs, timeframe, activeFormat.label);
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

  const handleDownloadMarkdown = () => {
    const content = editedMarkdown || report?.fullMarkdown;
    if (!content) return;
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sekh-${format}-${timeframe}-${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      {/* Header + Period Selector */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-[26px] sm:text-[30px] font-bold tracking-[-0.025em] text-foreground">
            Reports
          </h1>
          <p className="text-[15px] text-foreground-muted mt-1">
            Turn your documented work history into structured professional documents.
          </p>
        </div>

        <div className="relative shrink-0">
          <label htmlFor="report-period" className="sr-only">
            Reporting period
          </label>
          <select
            id="report-period"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as ReviewTimeframe)}
            className="w-full sm:w-auto appearance-none h-10 pl-3.5 pr-9 rounded-lg bg-surface border border-border text-[13px] font-medium text-foreground cursor-pointer"
          >
            {TIMEFRAME_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="w-4 h-4 text-foreground-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
      </header>

      {/* 5 Report Format Tabs */}
      <div
        role="tablist"
        aria-label="Report format"
        className="flex items-center gap-6 border-b border-border overflow-x-auto no-scrollbar"
      >
        {REPORT_FORMATS.map((item) => {
          const active = item.id === format;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFormat(item.id)}
              className={`pb-3 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'border-primary text-foreground font-semibold'
                  : 'border-transparent text-foreground-muted hover:text-foreground font-medium'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Two-Column Overview & Generation Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        <div className="md:col-span-7 rounded-xl bg-surface border border-border p-6 flex flex-col justify-between space-y-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-lg bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <FileBarChart2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-heading text-[20px] font-semibold tracking-[-0.015em] text-foreground">
                {activeTimeframe.short} {activeFormat.label}
              </h2>
              <p className="text-[14px] text-foreground-muted leading-relaxed">
                {activeFormat.description}
              </p>
              <p className="text-[13px] text-foreground-muted tabular-nums pt-1">
                Documented evidence:{' '}
                <strong className="text-foreground">{filteredLogs.length}</strong>{' '}
                {filteredLogs.length === 1 ? 'entry' : 'entries'} ({totalAccomplishments}{' '}
                {totalAccomplishments === 1 ? 'accomplishment' : 'accomplishments'})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating || filteredLogs.length === 0}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[14px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Generating report…</span>
                </>
              ) : (
                <>
                  <span>Generate report</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>

            {filteredLogs.length === 0 && (
              <Link
                to="/capture?mode=write"
                className="text-[13px] font-medium text-primary hover:underline"
              >
                Capture your first entry →
              </Link>
            )}
          </div>
        </div>

        <div className="md:col-span-5 rounded-xl bg-surface border border-border p-6 shadow-sm">
          <h3 className="font-heading text-[16px] font-semibold text-foreground mb-3.5">
            What&apos;s included
          </h3>
          <ul className="space-y-2.5">
            {activeFormat.includes.map((point) => (
              <li
                key={point}
                className="flex items-start gap-2.5 text-[14px] text-foreground-muted"
              >
                <CheckCircle2
                  className="w-4 h-4 text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Generated Document Result */}
      {report && (
        <section className="rounded-xl bg-surface border border-border overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-border bg-surface-subtle">
            <div>
              <h2 className="font-heading text-[19px] font-semibold text-foreground">
                {activeTimeframe.short} {activeFormat.label}
              </h2>
              <p className="text-[13px] text-foreground-muted tabular-nums mt-0.5">
                {activeTimeframe.label} · Based on {report.totalLogsAnalyzed} documented{' '}
                {report.totalLogsAnalyzed === 1 ? 'entry' : 'entries'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditingMarkdown((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                  isEditingMarkdown
                    ? 'bg-primary-subtle border-primary-border text-primary'
                    : 'border-border bg-surface hover:bg-surface-elevated text-foreground'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEditingMarkdown ? 'Preview' : 'Edit'}</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-surface-elevated text-[13px] font-medium text-foreground transition-colors cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-foreground-muted" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-[13px] font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export .md</span>
              </button>
            </div>
          </div>

          {rateLimitNotice && (
            <div className="px-6 py-3 bg-destructive-muted border-b border-destructive/25 flex flex-wrap items-center justify-between gap-3 text-[13px] text-destructive">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {rateLimitNotice.message} Showing an offline summary compiled from your local entries below.
                </span>
              </div>
              {rateLimitNotice.requiresAuth && (
                <Link to="/auth" className="font-semibold underline shrink-0 whitespace-nowrap">
                  Sign in free →
                </Link>
              )}
            </div>
          )}

          {usedLocalFallback && (
            <div className="px-6 py-3 bg-surface-subtle border-b border-border flex items-center gap-2 text-[13px] text-foreground-muted">
              <AlertCircle className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span>
                Generated offline directly from your local journal entries (server unavailable).
              </span>
            </div>
          )}

          <div className="p-6">
            {isEditingMarkdown ? (
              <div className="space-y-2">
                <label htmlFor="report-markdown-editor" className="text-[13px] font-medium text-foreground-muted">
                  Edit report Markdown
                </label>
                <textarea
                  id="report-markdown-editor"
                  value={editedMarkdown}
                  onChange={(e) => setEditedMarkdown(e.target.value)}
                  rows={16}
                  className="w-full rounded-lg bg-background border border-border p-4 text-[14px] leading-relaxed text-foreground focus:border-border-focus resize-y"
                />
              </div>
            ) : (
              <div className="space-y-6 max-w-[65ch]">
                <div className="space-y-2">
                  <h3 className="font-heading text-[16px] font-semibold text-foreground">
                    Executive summary
                  </h3>
                  <p className="text-[15px] leading-relaxed text-foreground">
                    {report.executiveSummary}
                  </p>
                </div>

                {report.impactBreakdown.map((area, idx) => (
                  <div key={idx} className="space-y-2">
                    <h3 className="font-heading text-[16px] font-semibold text-foreground">
                      {area.category}
                    </h3>
                    <ul className="space-y-1.5 list-disc pl-5 text-[15px] text-foreground leading-relaxed">
                      {area.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ))}

                {report.skillsDemonstrated && report.skillsDemonstrated.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-border">
                    <h3 className="font-heading text-[16px] font-semibold text-foreground">
                      Demonstrated areas
                    </h3>
                    <p className="text-[15px] text-foreground-muted leading-relaxed">
                      {report.skillsDemonstrated.join(' · ')}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
