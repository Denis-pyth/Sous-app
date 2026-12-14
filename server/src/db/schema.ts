import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  boolean,
  date,
  time,
  jsonb,
  bigint,
  primaryKey,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { AdapterAccountType } from '@auth/core/adapters';

// -----------------------------------------------------------------------------
// 1. AUTH.JS TABLES (Users, OAuth Accounts, Sessions, Verification)
// -----------------------------------------------------------------------------

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }),
  email: varchar('email', { length: 255 }).unique(),
  emailVerified: timestamp('email_verified', { mode: 'date' }),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const accounts = pgTable(
  'accounts',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 50 }).$type<AdapterAccountType>().notNull(),
    provider: varchar('provider', { length: 50 }).notNull(),
    providerAccountId: varchar('provider_account_id', { length: 255 }).notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: bigint('expires_at', { mode: 'number' }),
    token_type: varchar('token_type', { length: 50 }),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (account) => [
    primaryKey({ columns: [account.provider, account.providerAccountId] }),
  ]
);

export const sessions = pgTable('sessions', {
  sessionToken: varchar('session_token', { length: 255 }).primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
});

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    identifier: varchar('identifier', { length: 255 }).notNull(),
    token: varchar('token', { length: 255 }).notNull(),
    expires: timestamp('expires', { mode: 'date' }).notNull(),
  },
  (vt) => [
    primaryKey({ columns: [vt.identifier, vt.token] }),
  ]
);

// -----------------------------------------------------------------------------
// 2. WORK LOGS & PROOF OF WORK
// -----------------------------------------------------------------------------

export interface ExtractedTodo {
  title: string;
  due_date?: string;
}

export const workLogs = pgTable('work_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  logDate: date('log_date').defaultNow().notNull(),
  rawText: text('raw_text').notNull(),
  statusUpdate: text('status_update').notNull(),
  accomplishments: jsonb('accomplishments').$type<string[]>().default([]).notNull(),
  blockers: jsonb('blockers').$type<string[]>().default([]).notNull(),
  nextSteps: jsonb('next_steps').$type<ExtractedTodo[]>().default([]).notNull(),
  source: varchar('source', { length: 20 }).$type<'voice' | 'text'>().default('text').notNull(),
  isCompiled: boolean('is_compiled').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// -----------------------------------------------------------------------------
// 3. REMINDERS & ACTIONABLE TASKS
// -----------------------------------------------------------------------------

export const reminders = pgTable('reminders', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  workLogId: uuid('work_log_id').references(() => workLogs.id, { onDelete: 'set null' }),
  title: varchar('title', { length: 500 }).notNull(),
  notes: text('notes'),
  dueDate: date('due_date'),
  dueTime: time('due_time'),
  isImportant: boolean('is_important').default(false).notNull(),
  isCompleted: boolean('is_completed').default(false).notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  source: varchar('source', { length: 50 }).default('manual').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// -----------------------------------------------------------------------------
// 4. THIRD-PARTY INTEGRATION CONNECTIONS (Jira, Notion, Slack)
// -----------------------------------------------------------------------------

export const integrationConnections = pgTable(
  'integration_connections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: varchar('provider', { length: 50 }).notNull(), // 'jira' | 'notion' | 'slack'
    accessToken: text('access_token').notNull(),
    refreshToken: text('refresh_token'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    workspaceId: varchar('workspace_id', { length: 255 }),
    domain: varchar('domain', { length: 255 }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('idx_user_provider').on(table.userId, table.provider),
  ]
);

export type User = typeof users.$inferSelect;
export type WorkLog = typeof workLogs.$inferSelect;
export type Reminder = typeof reminders.$inferSelect;
export type IntegrationConnection = typeof integrationConnections.$inferSelect;
