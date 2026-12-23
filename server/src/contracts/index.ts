/**
 * Sous API Contracts
 * Single source of truth for request and response payloads between Client and Server.
 */

// -----------------------------------------------------------------------------
// Work Capture Contracts
// -----------------------------------------------------------------------------

export interface ExtractedTodoItem {
  title: string;
  due_date?: string;
}

export type StandupFormat = 'concise_slack' | 'detailed_manager' | 'jira_comment';

export interface CaptureRequest {
  rawText: string;
  saveToHistory?: boolean;
  format?: StandupFormat;
}

export interface TranscribeAudioRequest {
  audioBase64: string;
  mimeType: string;
}

export interface TranscribeAudioResponse {
  transcript: string;
}

export interface CaptureResponse {
  statusUpdate: string;
  accomplishments: string[];
  blockers: string[];
  todos: ExtractedTodoItem[];
  workLogId?: string;
  loggedAt: string;
}

// -----------------------------------------------------------------------------
// Long-Term Appraisal & Brag Sheet Generator (3-6 Months)
// -----------------------------------------------------------------------------

export type ReviewTimeframe =
  | '1_week'
  | '1_month'
  | '3_months'
  | '6_months'
  | '1_year'
  | 'all'
  | 'custom';
export type ReviewFormat =
  | 'executive_appraisal'
  | 'promotion_packet'
  | 'resume_brag_sheet'
  | 'standup_summary'
  | 'activity_overview'
  | 'recommendation_letter';

export interface GenerateReviewRequest {
  timeframe: ReviewTimeframe;
  format?: ReviewFormat;
  startDate?: string;
  endDate?: string;
  rangeLabel?: string;
}

export interface ReviewImpactArea {
  category: string; // e.g. "Backend Architecture", "Bug Fixes", "Leadership"
  highlights: string[];
}

export interface GenerateReviewResponse {
  timeframe: ReviewTimeframe;
  totalLogsAnalyzed: number;
  executiveSummary: string;
  impactBreakdown: ReviewImpactArea[];
  skillsDemonstrated: string[];
  fullMarkdown: string;
  startDate?: string;
  endDate?: string;
  rangeLabel?: string;
}

// -----------------------------------------------------------------------------
// Work Logs Entity Contracts
// -----------------------------------------------------------------------------

export type EntrySource = 'voice' | 'text';

export interface WorkLogDTO {
  id: string;
  userId: string;
  logDate: string; // YYYY-MM-DD
  rawText: string;
  statusUpdate: string;
  accomplishments: string[];
  blockers: string[];
  nextSteps: ExtractedTodoItem[];
  source?: EntrySource;
  isCompiled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ListWorkLogsResponse {
  logs: WorkLogDTO[];
  total: number;
}

// -----------------------------------------------------------------------------
// Reminders Entity Contracts
// -----------------------------------------------------------------------------

export type ReminderSource = 'manual' | 'work_capture';

export interface ReminderDTO {
  id: string;
  userId: string;
  workLogId?: string | null;
  title: string;
  notes?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
  isImportant: boolean;
  isCompleted: boolean;
  completedAt?: string | null;
  source: ReminderSource;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReminderRequest {
  title: string;
  notes?: string;
  dueDate?: string;
  dueTime?: string;
  isImportant?: boolean;
  workLogId?: string;
}

export interface UpdateReminderRequest {
  title?: string;
  notes?: string;
  dueDate?: string | null;
  dueTime?: string | null;
  isImportant?: boolean;
  isCompleted?: boolean;
}

// -----------------------------------------------------------------------------
// Integration Push Contracts (Jira, Notion, Slack)
// -----------------------------------------------------------------------------

export interface PushToJiraRequest {
  summary: string;
  description: string;
  issueType?: 'Task' | 'Bug' | 'Story';
  projectKey?: string;
}

export interface PushToJiraResponse {
  success: boolean;
  issueKey: string; // e.g. "PROJ-142"
  issueUrl: string;
}

export interface PushToNotionRequest {
  title: string;
  markdownContent: string;
  databaseId?: string;
}

export interface PushToNotionResponse {
  success: boolean;
  pageId: string;
  pageUrl: string;
}
