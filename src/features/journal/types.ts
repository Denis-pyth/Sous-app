import type { WorkLogDTO, ExtractedTodoItem, ReviewTimeframe, ReviewFormat, GenerateReviewResponse } from '../../types/contracts';

export type { WorkLogDTO, ExtractedTodoItem, ReviewTimeframe, ReviewFormat, GenerateReviewResponse };

export type JournalDateGroup = 'Today' | 'Yesterday' | 'This Week' | 'Earlier';

export interface GroupedWorkLogs {
  group: JournalDateGroup;
  logs: WorkLogDTO[];
}
