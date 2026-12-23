import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { reminders, type Reminder } from '../db/schema.js';
import type { ReminderDTO, ReminderSource } from '../contracts/index.js';
import {
  resolveActiveUserId,
  DatabaseUnavailableError,
  UnauthorizedSessionError,
  isDatabaseConnectionError,
} from '../middleware/userContext.js';

const router = Router();

const createReminderSchema = z.object({
  title: z.string().min(1).max(500),
  notes: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  dueTime: z.string().nullable().optional(),
  isImportant: z.boolean().optional(),
  source: z.enum(['manual', 'work_capture']).optional(),
  workLogId: z.string().uuid().nullable().optional(),
});

const batchCreateReminderSchema = z.object({
  items: z.array(createReminderSchema).min(1),
});

const updateReminderSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  notes: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  dueTime: z.string().nullable().optional(),
  isImportant: z.boolean().optional(),
  isCompleted: z.boolean().optional(),
});

const uuidSchema = z.string().uuid();

function toReminderDTO(row: Reminder): ReminderDTO {
  return {
    id: row.id,
    userId: row.userId,
    workLogId: row.workLogId ?? null,
    title: row.title,
    notes: row.notes ?? null,
    dueDate: row.dueDate ? String(row.dueDate) : null,
    dueTime: row.dueTime ? String(row.dueTime) : null,
    isImportant: Boolean(row.isImportant),
    isCompleted: Boolean(row.isCompleted),
    completedAt: row.completedAt instanceof Date ? row.completedAt.toISOString() : row.completedAt ?? null,
    source: (row.source === 'work_capture' ? 'work_capture' : 'manual') as ReminderSource,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

function handleRouteError(res: any, err: unknown, label: string) {
  if (err instanceof UnauthorizedSessionError) {
    return res.status(401).json({
      error: err.message,
      code: 'UNAUTHORIZED',
    });
  }
  if (err instanceof DatabaseUnavailableError || isDatabaseConnectionError(err)) {
    return res.status(503).json({
      error: 'Database unavailable — continuing in local-first mode.',
      offline: true,
    });
  }
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  console.error(`[${label}] Error:`, message);
  return res.status(500).json({ error: message });
}

// GET /api/reminders
router.get('/', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    const rows = await db
      .select()
      .from(reminders)
      .where(eq(reminders.userId, userId))
      .orderBy(desc(reminders.createdAt));

    return res.json({ reminders: rows.map(toReminderDTO) });
  } catch (err) {
    return handleRouteError(res, err, 'GET /api/reminders');
  }
});

// POST /api/reminders (single or { items: [...] } batch)
router.post('/', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);

    if (req.body && Array.isArray(req.body.items)) {
      const parsed = batchCreateReminderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid batch reminders payload', details: parsed.error.flatten() });
      }

      const inserted = await db
        .insert(reminders)
        .values(
          parsed.data.items.map((item) => ({
            userId,
            title: item.title.trim(),
            notes: item.notes ?? null,
            dueDate: item.dueDate || null,
            dueTime: item.dueTime || null,
            isImportant: item.isImportant ?? false,
            source: item.source ?? 'work_capture',
            workLogId: item.workLogId ?? null,
          }))
        )
        .returning();

      return res.status(201).json({ reminders: inserted.map(toReminderDTO) });
    }

    const parsed = createReminderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid reminder payload', details: parsed.error.flatten() });
    }

    const [created] = await db
      .insert(reminders)
      .values({
        userId,
        title: parsed.data.title.trim(),
        notes: parsed.data.notes ?? null,
        dueDate: parsed.data.dueDate || null,
        dueTime: parsed.data.dueTime || null,
        isImportant: parsed.data.isImportant ?? false,
        source: parsed.data.source ?? 'manual',
        workLogId: parsed.data.workLogId ?? null,
      })
      .returning();

    return res.status(201).json(toReminderDTO(created));
  } catch (err) {
    return handleRouteError(res, err, 'POST /api/reminders');
  }
});

// PATCH /api/reminders/:id
router.patch('/:id', async (req, res) => {
  try {
    if (!uuidSchema.safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Invalid reminder ID' });
    }

    const parsed = updateReminderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid update payload', details: parsed.error.flatten() });
    }

    const userId = await resolveActiveUserId(req);

    const updateValues: Record<string, unknown> = {
      ...parsed.data,
      updatedAt: new Date(),
    };

    if (typeof parsed.data.isCompleted === 'boolean') {
      updateValues.completedAt = parsed.data.isCompleted ? new Date() : null;
    }

    const [updated] = await db
      .update(reminders)
      .set(updateValues)
      .where(and(eq(reminders.id, req.params.id), eq(reminders.userId, userId)))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    return res.json(toReminderDTO(updated));
  } catch (err) {
    return handleRouteError(res, err, 'PATCH /api/reminders/:id');
  }
});

// DELETE /api/reminders/:id
router.delete('/:id', async (req, res) => {
  try {
    if (!uuidSchema.safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Invalid reminder ID' });
    }

    const userId = await resolveActiveUserId(req);

    const [deleted] = await db
      .delete(reminders)
      .where(and(eq(reminders.id, req.params.id), eq(reminders.userId, userId)))
      .returning({ id: reminders.id });

    if (!deleted) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    return res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    return handleRouteError(res, err, 'DELETE /api/reminders/:id');
  }
});

export default router;
