export interface TodoItem {
  title: string;
  due_date?: string;
  is_completed?: boolean;
}

export interface CaptureResult {
  statusUpdate: string;
  todos: TodoItem[];
  accomplishments?: string[];
  blockers?: string[];
  nextSteps?: string[];
}

export type IntegrationType = 'notion' | 'jira' | 'reminders';

export interface PushStatus {
  isPushing: boolean;
  isDone: boolean;
  error: string | null;
}
