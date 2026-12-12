// Validates app state read from storage (AsyncStorage or the cloud) before the
// app uses it. Bad, old or tampered data must never crash the app on launch:
// fields are repaired where it's safe, invalid items are dropped, and anything
// unrecoverable is rejected so the caller can keep what it already has.
import type { CategoryColor, ModePreference, ThemeName } from '../theme/tokens';
import type {
  AgeRange,
  AppState,
  FocusArea,
  Goal,
  GoalType,
  JournalEntry,
  Milestone,
  Mood,
  Pathway,
  PathwayProgress,
  PathwayStep,
  Settings,
  User,
} from './types';

/** Schema version this build understands. Bump it and add a step to `migrations` when AppState changes shape. */
export const SCHEMA_VERSION = 1;

/** Each entry upgrades data from version `n` to `n + 1`. */
const migrations: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  // 0: data saved before `version` existed has the same shape as v1.
  0: (d) => ({ ...d, version: 1 }),
};

const AGE_RANGES: readonly AgeRange[] = ['13-15', '16-18', '19-24', '25+'];
const FOCUS: readonly FocusArea[] = ['confidence', 'career', 'skill', 'calm'];
const GOAL_TYPES: readonly GoalType[] = ['fitness', 'career', 'learning', 'wellbeing', 'money', 'creative'];
const MOODS: readonly Mood[] = ['great', 'good', 'okay', 'low', 'stressed'];
const THEMES: readonly ThemeName[] = ['forest', 'ocean', 'sunset', 'lavender'];
const MODES: readonly ModePreference[] = ['auto', 'dark', 'light'];
const COLORS: readonly CategoryColor[] = ['coral', 'sunshine', 'lavender', 'teal', 'sky', 'pink', 'green'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** The built-in pathway; also where Path falls back when a custom one is gone. */
export const DEFAULT_PATHWAY = 'confidence-builder';

// Limits match the input fields, with headroom. They also cap what a tampered
// cloud document can push into memory.
const MAX = { name: 30, goalName: 60, milestone: 60, title: 60, text: 2000, prompt: 300, tag: 30, items: 5000 } as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' ? v.slice(0, max) : undefined);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined;
const isoDate = (v: unknown): string | undefined =>
  typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v)) ? v : undefined;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, MAX.items) : []);
const strings = (v: unknown, max: number): string[] => arr(v).filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, max));
const days = (v: unknown): string[] => [...new Set(strings(v, 10).filter((d) => DAY.test(d)))];
const int = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback;

function user(v: unknown): User | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  const firstName = str(v.firstName, MAX.name)?.trim();
  const ageRange =
    oneOf(v.ageRange, AGE_RANGES) ??
    (v.ageRange === '19-21' ? '19-24' : v.ageRange === '22+' ? '25+' : undefined);
  // Never guess an age: without a valid range the age gate has to run again.
  if (!id || !firstName || !ageRange) return null;
  return {
    id,
    firstName,
    ageRange,
    focus: oneOf(v.focus, FOCUS) ?? 'confidence',
    createdAt: isoDate(v.createdAt) ?? new Date().toISOString(),
    ...(str(v.email, 254) ? { email: str(v.email, 254) } : {}),
  };
}

function milestone(v: unknown): Milestone | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  const title = str(v.title, MAX.milestone);
  if (!id || !title) return null;
  const note = str(v.note, 140)?.trim();
  const due = isoDate(v.due);
  return { id, title, done: v.done === true, ...(note ? { note } : {}), ...(due ? { due } : {}) };
}

function pathwayStep(v: unknown): PathwayStep | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  const title = str(v.title, 40);
  const summary = str(v.summary, 220);
  const challenge = str(v.challenge, 220);
  const reflection = str(v.reflection, 220);
  if (!id || !title || !summary || !challenge || !reflection) return null;
  return {
    id,
    title,
    icon: str(v.icon, 20) ?? 'star',
    color: oneOf(v.color, COLORS) ?? 'sky',
    summary,
    challenge,
    reflection,
    minutes: int(v.minutes, 1, 120, 10),
    xp: int(v.xp, 0, 100, 20),
  };
}

function customPathway(v: unknown): Pathway | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  const title = str(v.title, 40);
  const steps = arr(v.steps)
    .slice(0, 12)
    .map(pathwayStep)
    .filter((s): s is PathwayStep => s !== null);
  if (!id || id === DEFAULT_PATHWAY || !title || steps.length === 0) return null;
  return {
    id,
    title,
    tagline: str(v.tagline, 90) ?? '',
    icon: str(v.icon, 20) ?? steps[0].icon,
    color: oneOf(v.color, COLORS) ?? steps[0].color,
    steps,
    ...(str(v.idea, 80) ? { idea: str(v.idea, 80) } : {}),
    ...(isoDate(v.createdAt) ? { createdAt: isoDate(v.createdAt) } : {}),
  };
}

function goal(v: unknown): Goal | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  const name = str(v.name, MAX.goalName);
  if (!id || !name) return null;
  const startDate = isoDate(v.startDate) ?? new Date().toISOString();
  return {
    id,
    userId: str(v.userId, 64) ?? '',
    name,
    type: oneOf(v.type, GOAL_TYPES) ?? 'learning',
    startDate,
    targetDate: isoDate(v.targetDate) ?? startDate,
    milestones: arr(v.milestones).map(milestone).filter((m): m is Milestone => m !== null),
    ...(isoDate(v.completedAt) ? { completedAt: isoDate(v.completedAt) } : {}),
  };
}

function entry(v: unknown, journalId: string): JournalEntry | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  const text = str(v.text, MAX.text);
  const createdAt = isoDate(v.createdAt);
  if (!id || text === undefined || !createdAt) return null;
  const mood = oneOf(v.mood, MOODS);
  const prompt = str(v.prompt, MAX.prompt);
  return {
    id,
    journalId,
    title: str(v.title, MAX.title) || 'Untitled reflection',
    text,
    createdAt,
    tags: strings(v.tags, MAX.tag),
    ...(mood ? { mood } : {}),
    ...(prompt ? { prompt } : {}),
  };
}

function pathway(v: unknown): PathwayProgress | null {
  if (!isObj(v)) return null;
  const id = str(v.id, 64);
  if (!id) return null;
  const completedAt: Record<string, string> = {};
  if (isObj(v.completedAt)) {
    for (const [step, at] of Object.entries(v.completedAt).slice(0, 100)) {
      const ok = isoDate(at);
      if (ok) completedAt[step.slice(0, 64)] = ok;
    }
  }
  return {
    id,
    userId: str(v.userId, 64) ?? '',
    title: str(v.title, 80) ?? '',
    completedSteps: [...new Set(strings(v.completedSteps, 64))],
    completedAt,
    startedAt: isoDate(v.startedAt) ?? new Date().toISOString(),
    ...(isoDate(v.targetDate) ? { targetDate: isoDate(v.targetDate) } : {}),
  };
}

function settings(v: unknown, defaults: Settings): Settings {
  if (!isObj(v)) return defaults;
  return {
    theme: oneOf(v.theme, THEMES) ?? defaults.theme,
    mode: oneOf(v.mode, MODES) ?? defaults.mode,
    reminders: typeof v.reminders === 'boolean' ? v.reminders : defaults.reminders,
    reminderHour: int(v.reminderHour, 0, 23, defaults.reminderHour),
    reminderMinute: int(v.reminderMinute, 0, 59, defaults.reminderMinute),
    haptics: typeof v.haptics === 'boolean' ? v.haptics : defaults.haptics,
  };
}

export type ParseResult = { ok: true; state: AppState } | { ok: false; reason: string };

/**
 * Turns unknown stored data into a safe AppState.
 * `defaults` supplies a fresh state for anything missing.
 */
export function parseState(raw: unknown, defaults: AppState): ParseResult {
  if (!isObj(raw)) return { ok: false, reason: 'not an object' };

  let data: Obj = raw;
  let version = typeof data.version === 'number' && Number.isInteger(data.version) ? data.version : 0;
  if (version > SCHEMA_VERSION) {
    // Written by a newer app version (e.g. synced from another device): don't
    // downgrade it, or we'd drop fields that build relies on.
    return { ok: false, reason: `schema v${version} is newer than this build (v${SCHEMA_VERSION})` };
  }
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) return { ok: false, reason: `no migration from v${version}` };
    data = step(data);
    version += 1;
  }

  const u = user(data.user);
  if (data.user != null && !u) return { ok: false, reason: 'invalid user profile' };

  const journalRaw = isObj(data.journal) ? data.journal : {};
  const journalId = str(journalRaw.id, 64) || defaults.journal.id;
  const reactions = isObj(data.reactions) ? data.reactions : {};
  const xp = typeof data.xp === 'number' && Number.isFinite(data.xp) ? Math.max(0, Math.round(data.xp)) : 0;

  const state: AppState = {
    version: SCHEMA_VERSION,
    user: u,
    goals: arr(data.goals).map(goal).filter((g): g is Goal => g !== null),
    journal: {
      id: journalId,
      userId: str(journalRaw.userId, 64) ?? u?.id ?? '',
      entries: arr(journalRaw.entries)
        .map((e) => entry(e, journalId))
        .filter((e): e is JournalEntry => e !== null),
    },
    pathways: arr(data.pathways).map(pathway).filter((p): p is PathwayProgress => p !== null),
    customPathways: [],
    activePathway: DEFAULT_PATHWAY,
    settings: settings(data.settings, defaults.settings),
    activityDays: days(data.activityDays),
    sparkReads: days(data.sparkReads),
    reactions: { liked: [...new Set(strings(reactions.liked, 64))], saved: [...new Set(strings(reactions.saved, 64))] },
    xp,
    badges: [...new Set(strings(data.badges, 64))],
  };

  // Custom pathways: unique ids, at most 20 kept.
  const seen = new Set<string>();
  state.customPathways = arr(data.customPathways)
    .map(customPathway)
    .filter((p): p is Pathway => p !== null && !seen.has(p.id) && !!seen.add(p.id))
    .slice(0, 20);
  const active = str(data.activePathway, 64);
  state.activePathway = active && seen.has(active) ? active : DEFAULT_PATHWAY;

  return { ok: true, state };
}
