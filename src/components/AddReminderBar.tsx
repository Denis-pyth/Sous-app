import { useState, useRef, useEffect } from 'react';
import { Plus, Mic } from 'lucide-react';

interface AddReminderBarProps {
  onAdd: (title: string, dueDate?: string, dueTime?: string) => void;
}

export function AddReminderBar({ onAdd }: AddReminderBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (expanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [expanded]);

  const handleSubmit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    onAdd(trimmed, dueDate || undefined, dueTime || undefined);
    setTitle('');
    setDueDate('');
    setDueTime('');
    setExpanded(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    } else if (e.key === 'Escape') {
      setExpanded(false);
      setTitle('');
    }
  };

  if (!expanded) {
    return (
      <div className="fixed bottom-16 left-0 right-0 z-40 px-4">
        <div className="max-w-lg mx-auto">
          <button
            onClick={() => setExpanded(true)}
            className="w-full flex items-center gap-3 px-5 py-3.5 rounded-xl bg-surface border border-border text-foreground-muted hover:text-foreground hover:bg-surface-elevated transition-all duration-150 cursor-pointer shadow-sm"
          >
            <Plus className="w-5 h-5 text-primary" />
            <span className="text-[15px]">Add a reminder</span>
            <Mic className="w-4 h-4 ml-auto text-foreground-muted/50" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-16 left-0 right-0 z-40 px-4">
      <div className="max-w-lg mx-auto bg-surface-elevated rounded-xl border border-border shadow-md p-4">
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="What do you need to remember?"
          className="w-full bg-transparent text-foreground text-[15px] placeholder:text-foreground-muted outline-none mb-3"
        />
        <div className="flex items-center gap-2 mb-3">
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="flex-1 bg-surface border border-border rounded-lg px-3 py-2 text-[13px] text-foreground outline-none focus:border-primary transition-colors duration-200 cursor-pointer"
          />
          <input
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            className="flex-1 bg-surface border border-border rounded-lg px-3 py-2 text-[13px] text-foreground outline-none focus:border-primary transition-colors duration-200 cursor-pointer"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setExpanded(false);
              setTitle('');
            }}
            className="flex-1 py-2.5 rounded-lg text-[14px] font-medium text-foreground-muted hover:text-foreground transition-colors duration-150 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!title.trim()}
            className="flex-1 py-2.5 rounded-lg bg-primary text-white text-[14px] font-semibold transition-all duration-150 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
