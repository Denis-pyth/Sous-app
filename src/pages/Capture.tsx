import { useState } from 'react';
import { Sparkles, Copy, ListTodo, Check, FileText, Briefcase } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { TodoItem } from '../lib/supabase';

export function Capture() {
  const [rawText, setRawText] = useState('');
  const [processing, setProcessing] = useState(false);
  const [statusUpdate, setStatusUpdate] = useState<string | null>(null);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [selectedTodos, setSelectedTodos] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [addedToReminders, setAddedToReminders] = useState(false);
  const [pushingToNotion, setPushingToNotion] = useState(false);
  const [pushingToJira, setPushingToJira] = useState(false);
  const [notionDone, setNotionDone] = useState(false);
  const [jiraDone, setJiraDone] = useState(false);

  const getSession = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error('Not authenticated');
    return session.access_token;
  };

  const handleCapture = async () => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    setProcessing(true);
    setError(null);
    setStatusUpdate(null);
    setTodos([]);

    try {
      const token = await getSession();

      const fnUrl =
        'https://oywloahxzzbekpcsueho.supabase.co/functions/v1/ai-chat';

      const response = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode: 'work_capture',
          text: trimmed,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || `Edge function returned ${response.status}`);
      }

      if (data.statusUpdate) setStatusUpdate(data.statusUpdate);
      if (data.todos) {
        setTodos(data.todos);
        setSelectedTodos(
          new Set(data.todos.map((_: TodoItem, i: number) => i))
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown error';
      setError(message || "We couldn't process your text — try again?");
    } finally {
      setProcessing(false);
    }
  };

  const handlePushToNotion = async () => {
    if (!statusUpdate) return;
    setPushingToNotion(true);
    setNotionDone(false);
    try {
      const token = await getSession();
      const response = await fetch(
        'https://oywloahxzzbekpcsueho.supabase.co/functions/v1/notion-push',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: statusUpdate.slice(0, 60) + '…',
            content: statusUpdate,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Notion returned ${response.status}`);
      }
      setNotionDone(true);
      setTimeout(() => setNotionDone(false), 3000);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Notion push failed';
      setError(message);
    } finally {
      setPushingToNotion(false);
    }
  };

  const handlePushToJira = async () => {
    if (!statusUpdate) return;
    setPushingToJira(true);
    setJiraDone(false);
    try {
      const token = await getSession();
      const response = await fetch(
        'https://oywloahxzzbekpcsueho.supabase.co/functions/v1/jira-push',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: statusUpdate.slice(0, 80),
            content: statusUpdate,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok || data.error) {
        throw new Error(data.error || `Jira returned ${response.status}`);
      }
      setJiraDone(true);
      setTimeout(() => setJiraDone(false), 3000);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Jira push failed';
      setError(message);
    } finally {
      setPushingToJira(false);
    }
  };

  const handleCopy = async () => {
    if (statusUpdate) {
      await navigator.clipboard.writeText(statusUpdate);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleAddToReminders = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const selectedItems = todos.filter((_, i) => selectedTodos.has(i));

    const reminders = selectedItems.map((todo) => ({
      user_id: user.id,
      title: todo.title,
      type: 'standard' as const,
      due_date: todo.due_date || null,
      source: 'work_capture' as const,
    }));

    const { error: insertError } = await supabase
      .from('reminders')
      .insert(reminders);

    if (insertError) {
      setError("We couldn't save those reminders — try again?");
    } else {
      setAddedToReminders(true);
      setTimeout(() => setAddedToReminders(false), 3000);
    }
  };

  const toggleTodo = (index: number) => {
    setSelectedTodos((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  return (
    <div className="flex flex-col min-h-full">
      <header className="px-5 pt-12 pb-4">
        <h1 className="text-2xl font-bold text-foreground">Work Capture</h1>
        <p className="text-[13px] text-foreground-muted mt-1">
          Paste meeting notes, chat transcripts, or a rambling update — I'll turn it
          into a clean status update and actionable to-dos.
        </p>
      </header>

      <div className="px-5 flex-1">
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-destructive-muted text-destructive text-sm">
            {error}
          </div>
        )}

        {/* Input */}
        <textarea
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Paste your notes here..."
          rows={6}
          className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-[15px] text-foreground placeholder:text-foreground-muted outline-none focus:border-primary transition-colors duration-200 resize-none"
        />

        <button
          onClick={handleCapture}
          disabled={!rawText.trim() || processing}
          className="mt-3 w-full py-3 rounded-xl bg-primary text-white font-semibold text-[15px] transition-all duration-150 active:scale-[0.97] hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
        >
          <Sparkles className="w-5 h-5" />
          {processing ? 'Processing…' : 'Capture'}
        </button>

        {/* Loading skeleton */}
        {processing && (
          <div className="mt-6 space-y-4">
            <div className="h-24 rounded-xl skeleton-shimmer" />
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-lg skeleton-shimmer" />
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        {statusUpdate && (
          <div className="mt-6 space-y-4">
            {/* Status Update Card */}
            <div className="bg-surface border border-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] font-medium text-foreground-muted">
                  Status Update
                </span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 text-[13px] text-primary hover:text-primary-hover transition-colors duration-150 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <p className="text-[15px] text-foreground leading-relaxed">
                {statusUpdate}
              </p>

              {/* Push actions */}
              <div className="flex gap-2 mt-3 pt-3 border-t border-border">
                <button
                  onClick={handlePushToNotion}
                  disabled={pushingToNotion}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-elevated hover:bg-border/30 text-[13px] text-foreground-muted hover:text-foreground transition-all duration-150 disabled:opacity-40 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  {notionDone ? 'Pushed ✓' : pushingToNotion ? '…' : 'Push to Notion'}
                </button>
                <button
                  onClick={handlePushToJira}
                  disabled={pushingToJira}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-elevated hover:bg-border/30 text-[13px] text-foreground-muted hover:text-foreground transition-all duration-150 disabled:opacity-40 cursor-pointer"
                >
                  <Briefcase className="w-4 h-4" />
                  {jiraDone ? 'Pushed ✓' : pushingToJira ? '…' : 'Push to Jira'}
                </button>
              </div>
            </div>

            {/* Extracted To-dos */}
            {todos.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[13px] font-medium text-foreground-muted">
                    Extracted To-dos
                  </span>
                  <button
                    onClick={handleAddToReminders}
                    disabled={selectedTodos.size === 0 || addedToReminders}
                    className="flex items-center gap-1.5 text-[13px] text-primary hover:text-primary-hover transition-colors duration-150 disabled:opacity-40 cursor-pointer"
                  >
                    <ListTodo className="w-4 h-4" />
                    {addedToReminders ? 'Added!' : 'Add to Reminders'}
                  </button>
                </div>
                <div className="space-y-2">
                  {todos.map((todo, index) => (
                    <button
                      key={index}
                      onClick={() => toggleTodo(index)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all duration-150 cursor-pointer ${
                        selectedTodos.has(index)
                          ? 'bg-surface border-border'
                          : 'bg-surface/50 border-border/50 opacity-50'
                      }`}
                    >
                      <div
                        className={`shrink-0 w-[20px] h-[20px] rounded-md border-2 flex items-center justify-center transition-all duration-200 ${
                          selectedTodos.has(index)
                            ? 'bg-primary border-primary'
                            : 'border-foreground-muted/40'
                        }`}
                      >
                        {selectedTodos.has(index) && (
                          <svg
                            width="10"
                            height="10"
                            viewBox="0 0 12 12"
                            fill="none"
                            stroke="white"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M1 6l3 3 7-7" />
                          </svg>
                        )}
                      </div>
                      <span className="text-[15px] text-foreground text-left">
                        {todo.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
