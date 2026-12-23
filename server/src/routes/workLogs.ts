import { Router } from 'express';
import { and, desc, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.js';
import { workLogs, type WorkLog } from '../db/schema.js';
import type { WorkLogDTO } from '../contracts/index.js';
import {
  resolveActiveUserId,
  DatabaseUnavailableError,
  UnauthorizedSessionError,
  isDatabaseConnectionError,
} from '../middleware/userContext.js';

const router = Router();

const todoSchema = z.object({
  title: z.string().min(1),
  due_date: z.string().optional(),
});

const createWorkLogSchema = z.object({
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  rawText: z.string().min(1),
  statusUpdate: z.string().min(1),
  accomplishments: z.array(z.string()).default([]),
  blockers: z.array(z.string()).default([]),
  nextSteps: z.array(todoSchema).default([]),
  source: z.enum(['voice', 'text']).default('text'),
  isCompiled: z.boolean().default(true),
});

const updateWorkLogSchema = z.object({
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  rawText: z.string().min(1).optional(),
  statusUpdate: z.string().min(1).optional(),
  accomplishments: z.array(z.string()).optional(),
  blockers: z.array(z.string()).optional(),
  nextSteps: z.array(todoSchema).optional(),
  source: z.enum(['voice', 'text']).optional(),
  isCompiled: z.boolean().optional(),
});

const uuidSchema = z.string().uuid();

function toWorkLogDTO(row: WorkLog): WorkLogDTO {
  return {
    id: row.id,
    userId: row.userId,
    logDate: typeof row.logDate === 'string' ? row.logDate : String(row.logDate),
    rawText: row.rawText,
    statusUpdate: row.statusUpdate,
    accomplishments: Array.isArray(row.accomplishments) ? row.accomplishments : [],
    blockers: Array.isArray(row.blockers) ? row.blockers : [],
    nextSteps: Array.isArray(row.nextSteps) ? row.nextSteps : [],
    source: row.source === 'voice' ? 'voice' : 'text',
    isCompiled: row.isCompiled ?? true,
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

// GET /api/work-logs
router.get('/', async (req, res) => {
  try {
    const userId = await resolveActiveUserId(req);
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const since = typeof req.query.since === 'string' ? req.query.since.trim() : '';

    const conditions = [eq(workLogs.userId, userId)];
    if (since && /^\d{4}-\d{2}-\d{2}$/.test(since)) {
      conditions.push(gte(workLogs.logDate, since));
    }

    const rows = await db
      .select()
      .from(workLogs)
      .where(and(...conditions))
      .orderBy(desc(workLogs.logDate), desc(workLogs.createdAt));

    let dtos = rows.map(toWorkLogDTO);
    if (search) {
      dtos = dtos.filter(
        (l) =>
          l.statusUpdate.toLowerCase().includes(search) ||
          l.rawText.toLowerCase().includes(search) ||
          l.accomplishments.some((a) => a.toLowerCase().includes(search)) ||
          l.blockers.some((b) => b.toLowerCase().includes(search)) ||
          l.nextSteps.some((n) => n.title.toLowerCase().includes(search))
      );
    }

    return res.json({ logs: dtos, total: dtos.length });
  } catch (err) {
    return handleRouteError(res, err, 'GET /api/work-logs');
  }
});

// POST /api/work-logs
router.post('/', async (req, res) => {
  try {
    const parsed = createWorkLogSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid work log payload', details: parsed.error.flatten() });
    }

    const userId = await resolveActiveUserId(req);
    const todayStr = new Date().toISOString().split('T')[0];

    const [created] = await db
      .insert(workLogs)
      .values({
        userId,
        logDate: parsed.data.logDate || todayStr,
        rawText: parsed.data.rawText,
        statusUpdate: parsed.data.statusUpdate,
        accomplishments: parsed.data.accomplishments,
        blockers: parsed.data.blockers,
        nextSteps: parsed.data.nextSteps,
        source: parsed.data.source,
        isCompiled: parsed.data.isCompiled,
      })
      .returning();

    return res.status(201).json(toWorkLogDTO(created));
  } catch (err) {
    return handleRouteError(res, err, 'POST /api/work-logs');
  }
});

// PATCH /api/work-logs/:id
router.patch('/:id', async (req, res) => {
  try {
    if (!uuidSchema.safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Invalid work log ID' });
    }

    const parsed = updateWorkLogSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid update payload', details: parsed.error.flatten() });
    }

    const userId = await resolveActiveUserId(req);

    const [updated] = await db
      .update(workLogs)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(and(eq(workLogs.id, req.params.id), eq(workLogs.userId, userId)))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: 'Work log not found' });
    }

    return res.json(toWorkLogDTO(updated));
  } catch (err) {
    return handleRouteError(res, err, 'PATCH /api/work-logs/:id');
  }
});

// DELETE /api/work-logs/:id
router.delete('/:id', async (req, res) => {
  try {
    if (!uuidSchema.safeParse(req.params.id).success) {
      return res.status(400).json({ error: 'Invalid work log ID' });
    }

    const userId = await resolveActiveUserId(req);

    const [deleted] = await db
      .delete(workLogs)
      .where(and(eq(workLogs.id, req.params.id), eq(workLogs.userId, userId)))
      .returning({ id: workLogs.id });

    if (!deleted) {
      return res.status(404).json({ error: 'Work log not found' });
    }

    return res.json({ deleted: true, id: deleted.id });
  } catch (err) {
    return handleRouteError(res, err, 'DELETE /api/work-logs/:id');
  }
});

export default router;
