export type ReminderSource = 'manual' | 'work_capture';

export interface Reminder {
  id: string;
  user_id: string;
  work_log_id?: string | null;
  title: string;
  notes: string | null;
  is_important: boolean;
  due_date: string | null;
  due_time: string | null;
  is_completed: boolean;
  completed_at: string | null;
  source: ReminderSource | null;
  created_at: string;
  updated_at: string;
}

export interface TodoItem {
  title: string;
  due_date?: string;
}
