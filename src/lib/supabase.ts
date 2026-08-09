import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://oywloahxzzbekpcsueho.supabase.co';
const supabaseKey = 'sb_publishable_kw5y15UO72mtKc1AK8CKSA_GuSnhzhi';

export const supabase = createClient(supabaseUrl, supabaseKey);

// Database types
export type ReminderType = 'standard' | 'meal' | 'sleep_wake';
export type MealType = 'breakfast' | 'lunch' | 'dinner';
export type ReminderSource = 'manual' | 'work_capture';

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  notion_token_encrypted: string | null;
  notion_database_id: string | null;
  jira_domain: string | null;
  jira_email: string | null;
  jira_token_encrypted: string | null;
  jira_project_key: string | null;
  google_token_encrypted: string | null;
  google_refresh_token_encrypted: string | null;
  bedtime_time: string | null;
  wakeup_time: string | null;
  breakfast_time: string | null;
  lunch_time: string | null;
  dinner_time: string | null;
  created_at: string;
  updated_at: string;
}

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  type: ReminderType;
  meal_type: MealType | null;
  is_important: boolean;
  due_date: string | null;
  due_time: string | null;
  is_completed: boolean;
  completed_at: string | null;
  source: ReminderSource | null;
  created_at: string;
  updated_at: string;
}

export interface WorkCapture {
  id: string;
  user_id: string;
  raw_text: string;
  status_update: string | null;
  todos_json: { title: string; due_date?: string }[] | null;
  created_at: string;
}

export interface TodoItem {
  title: string;
  due_date?: string;
}
