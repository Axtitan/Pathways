// Spots the moments worth a congratulations screen: a streak reaching a
// milestone, or a newly earned patch. Pure, so the store can call it on every
// change and the screen can describe what the person just did.
import { dayKey, streakFrom } from '../data/dates';
import type { AppState } from '../data/types';

export const STREAK_MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

/** The streak length to aim for after `days`. */
export function nextMilestone(days: number) {
  return STREAK_MILESTONES.find((m) => m > days) ?? (Math.floor(days / 100) + 1) * 100;
}

/** What the person did that caused the change. */
export type Trigger = 'spark' | 'journal' | 'goal' | 'step' | 'checkpoint' | 'newGoal' | 'pathway' | 'other';

export type Celebration =
  | { key: string; kind: 'streak'; days: number; from: Trigger; badge?: string }
  | { key: string; kind: 'badge'; id: string; from: Trigger };

const count = {
  goalsDone: (s: AppState) => s.goals.filter((g) => g.completedAt).length,
  steps: (s: AppState) => s.pathways.reduce((n, p) => n + p.completedSteps.length, 0),
  ticks: (s: AppState) => s.goals.reduce((n, g) => n + g.milestones.filter((m) => m.done).length, 0),
};

export function triggerOf(prev: AppState, next: AppState): Trigger {
  if (next.sparkReads.length > prev.sparkReads.length) return 'spark';
  if (next.journal.entries.length > prev.journal.entries.length) return 'journal';
  if (count.goalsDone(next) > count.goalsDone(prev)) return 'goal';
  if (count.steps(next) > count.steps(prev)) return 'step';
  if (count.ticks(next) > count.ticks(prev)) return 'checkpoint';
  if (next.goals.length > prev.goals.length) return 'newGoal';
  if (next.customPathways.length > prev.customPathways.length) return 'pathway';
  return 'other';
}

/**
 * The celebrations earned going from `prev` to `next`. Onboarding (no profile
 * before) earns none: its own finale already celebrates.
 */
export function celebrationsBetween(prev: AppState, next: AppState, today = new Date()): Celebration[] {
  if (!prev.user || !next.user) return [];
  const fresh = next.badges.filter((b) => !prev.badges.includes(b));
  const before = streakFrom(prev.activityDays, today);
  const after = streakFrom(next.activityDays, today);
  const hit = STREAK_MILESTONES.filter((m) => m > before && m <= after).pop();
  if (!fresh.length && !hit) return [];

  const from = triggerOf(prev, next);
  const out: Celebration[] = [];
  if (hit) {
    // The 3- and 7-day patches arrive with their streak: one screen shows both.
    const badge = fresh.find((b) => b === `streak-${hit}`);
    out.push({ key: `streak-${hit}-${dayKey(today)}`, kind: 'streak', days: hit, from, badge });
  }
  for (const id of fresh) {
    if (out.some((c) => c.kind === 'streak' && c.badge === id)) continue;
    out.push({ key: `badge-${id}`, kind: 'badge', id, from });
  }
  return out;
}
