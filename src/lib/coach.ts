// The app's side of the planner: calls POST /api/coach (src/app/api/coach+api.ts)
// and checks what comes back. Relative URLs reach the dev server in development;
// a production native build needs the expo-router `origin` set in app.json.
import { addDays, daysUntil } from '../data/dates';
import type { DraftMilestone, Goal, GoalType, User } from '../data/types';
import {
  parseCheckpoints,
  parsePathway,
  type CoachRequest,
  type PathwayResult,
} from './coachSchema';
import { track } from './cloud';

export type CoachErrorKind = 'not_ready' | 'busy' | 'offline' | 'declined' | 'failed';

export class CoachError extends Error {
  constructor(readonly kind: CoachErrorKind) {
    super(kind);
  }
}

/** Friendly words for each failure, shown inline where the plan would be. */
export const coachErrorText: Record<CoachErrorKind, string> = {
  not_ready: "The planner isn't switched on yet. You can still write your own checkpoints.",
  busy: 'The planner is busy right now. Give it a minute and try again.',
  offline: "Couldn't reach the planner. Check your connection and try again.",
  declined: "The planner couldn't help with that one. Try wording it differently.",
  failed: 'Something went wrong making your plan. Try again.',
};

async function post(body: CoachRequest, signal?: AbortSignal): Promise<unknown> {
  // Give up after a minute, or when the caller cancels.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 60_000);
  const cancel = () => ctrl.abort();
  signal?.addEventListener('abort', cancel);
  let res: Response;
  try {
    res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new CoachError('offline');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
  const data: unknown = await res.json().catch(() => null);
  if (res.ok) return data;
  const code = typeof data === 'object' && data && 'error' in data ? String((data as { error: unknown }).error) : '';
  if (res.status === 503 || code === 'not_configured') throw new CoachError('not_ready');
  if (res.status === 429) throw new CoachError('busy');
  if (code === 'declined') throw new CoachError('declined');
  throw new CoachError('failed');
}

const profileOf = (user: User) => ({ ageRange: user.ageRange, focus: user.focus });

export type PlannedCheckpoints = { type: GoalType; checkpoints: DraftMilestone[] };

/**
 * Checkpoints for a goal. With `existing` it suggests the next few instead of a fresh plan.
 * Due dates come back as ISO dates counted from today, inside the target date.
 */
export async function planCheckpoints(
  user: User,
  goal: { name: string; type?: GoalType; targetDate: string; existing?: Goal['milestones'] },
  signal?: AbortSignal,
): Promise<PlannedCheckpoints> {
  const daysLeft = Math.max(1, daysUntil(goal.targetDate));
  const data = await post(
    {
      kind: 'checkpoints',
      profile: profileOf(user),
      goal: {
        name: goal.name.trim(),
        type: goal.type,
        daysLeft,
        existing: (goal.existing ?? []).map((m) => ({ title: m.title, done: m.done })),
      },
    },
    signal,
  );
  const parsed = parseCheckpoints(data, daysLeft);
  if (!parsed) throw new CoachError('failed');
  track('checkpoints_planned', { count: parsed.checkpoints.length, next: Boolean(goal.existing?.length) });
  const today = new Date();
  return {
    type: parsed.type,
    checkpoints: parsed.checkpoints.map((c) => ({
      title: c.title,
      note: c.note || undefined,
      due: addDays(today, c.dueInDays).toISOString(),
    })),
  };
}

/** A guided pathway designed from the person's own idea. */
export async function planPathway(user: User, idea: string, signal?: AbortSignal): Promise<PathwayResult> {
  const data = await post({ kind: 'pathway', profile: profileOf(user), idea: idea.trim() }, signal);
  const parsed = parsePathway(data);
  if (!parsed) throw new CoachError('failed');
  return parsed;
}

export const coachErrorOf = (e: unknown): CoachErrorKind => (e instanceof CoachError ? e.kind : 'failed');
