import React from 'react';
import { Sparkles, Loader2, CheckCircle2, RotateCcw, AlertCircle } from 'lucide-react';

interface BraindumpEditorProps {
  value: string;
  onChange: (val: string) => void;
  onProcess: () => void;
  onClear: () => void;
  isProcessing: boolean;
  saveStatus: 'saved' | 'saving' | 'idle';
  hasRestoredDraft: boolean;
  onDismissRestored: () => void;
  error?: string | null;
}

const QUICK_STARTERS = [
  'Fixed authentication token bug',
  'Merged payment gateway integration PR',
  'Debugging Redis memory leak on staging',
  'Aligned with designer on responsive dashboard',
];

export function BraindumpEditor({
  value,
  onChange,
  onProcess,
  onClear,
  isProcessing,
  saveStatus,
  hasRestoredDraft,
  onDismissRestored,
  error,
}: BraindumpEditorProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isProcessing && value.trim()) {
        onProcess();
      }
    }
  };

  const appendStarter = (starter: string) => {
    if (!value.trim()) {
      onChange(starter);
    } else {
      onChange(`${value}\n• ${starter}`);
    }
  };

  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-3">
      {/* Restored Draft Notice */}
      {hasRestoredDraft && (
        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary transition-all">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Restored your unsaved draft from this device.</span>
          </div>
          <button
            onClick={onDismissRestored}
            className="text-foreground-muted hover:text-foreground font-medium underline text-[11px] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Textarea Container */}
      <div className="relative rounded-2xl bg-surface border border-border focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/10 transition-all duration-200">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Exhausted after a long day? Braindump here...
e.g. Fixed the iOS push notification bug, deployed staging v2.4, reviewed 3 PRs, but still blocked on AWS production keys."
          rows={6}
          className="w-full bg-transparent px-4 py-3.5 text-[15px] leading-relaxed text-foreground placeholder:text-foreground-muted/60 resize-none outline-none"
        />

        {/* Footer inside Textarea */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-border/50 text-xs text-foreground-muted">
          <div className="flex items-center gap-3">
            {saveStatus === 'saved' && value.trim() && (
              <span className="flex items-center gap-1 text-[11px] text-emerald-500 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Draft saved locally
              </span>
            )}
            {saveStatus === 'saving' && (
              <span className="flex items-center gap-1 text-[11px] text-amber-500 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Saving draft...
              </span>
            )}
            <span className="text-[11px] opacity-70">
              {wordCount} words
            </span>
          </div>

          <div className="flex items-center gap-2">
            {value.trim() && (
              <button
                type="button"
                onClick={onClear}
                disabled={isProcessing}
                className="flex items-center gap-1 px-2 py-1 rounded text-[11px] hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                title="Clear current text"
              >
                <RotateCcw className="w-3 h-3" />
                Clear
              </button>
            )}
            <span className="hidden sm:inline-block text-[11px] text-foreground-muted/60">
              Ctrl+Enter to generate
            </span>
          </div>
        </div>
      </div>

      {/* Quick Starter Chips */}
      {!value && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] font-medium text-foreground-muted uppercase tracking-wider">
            Quick starters:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_STARTERS.map((starter, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => appendStarter(starter)}
                className="text-[12px] px-2.5 py-1 rounded-full bg-surface hover:bg-surface-elevated border border-border/80 text-foreground-muted hover:text-foreground transition-all cursor-pointer"
              >
                + {starter}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary Action Button */}
      <button
        type="button"
        onClick={onProcess}
        disabled={isProcessing || !value.trim()}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-[14px] font-semibold transition-all duration-150 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm shadow-primary/20"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Analyzing your work & crafting standup...
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            Transform into Standup & Proof of Work
          </>
        )}
      </button>
    </div>
  );
}
