// The contract between the app and the coach API route (src/app/api/coach+api.ts).
// Pure code with no secrets: the server uses it to check requests and Claude's
// answers, and the app uses it to check what the server sends back.
import type { CategoryColor } from '../theme/tokens';
import type { AgeRange, FocusArea, GoalType } from '../data/types';

export const AGE_RANGES: readonly AgeRange[] = ['13-15', '16-18', '19-24', '25+'];
export const FOCUS_AREAS: readonly FocusArea[] = ['confidence', 'career', 'skill', 'calm'];
export const GOAL_TYPES: readonly GoalType[] = ['fitness', 'career', 'learning', 'wellbeing', 'money', 'creative'];
export const STEP_COLORS: readonly CategoryColor[] = ['coral', 'sunshine', 'lavender', 'teal', 'sky', 'pink', 'green'];
/** Icons Claude may pick for pathway steps; all exist in components/Icon. */
export const STEP_ICONS = [
  'star', 'trophy', 'megaphone', 'users', 'mountain', 'sparkle', 'book', 'heart', 'target', 'route',
  'zap', 'pencil', 'bulb', 'flame', 'smile', 'clock', 'calendar', 'message', 'award', 'palette', 'sun', 'moon',
] as const;

export const LIMITS = {
  goal: 60,
  idea: 80,
  checkpoint: 60,
  note: 140,
  existing: 12,
  pathwayTitle: 40,
  tagline: 90,
  stepTitle: 40,
  stepText: 220,
  maxHorizonDays: 730,
} as const;

export type Profile = { ageRange: AgeRange; focus: FocusArea };

export type CheckpointsRequest = {
  kind: 'checkpoints';
  profile: Profile;
  goal: {
    name: string;
    type?: GoalType;
    /** Days from today to the goal's target date. */
    daysLeft: number;
    /** Checkpoints the goal already has, when asking for the next few. */
    existing: { title: string; done: boolean }[];
  };
};

export type PathwayRequest = { kind: 'pathway'; profile: Profile; idea: string };

export type CoachRequest = CheckpointsRequest | PathwayRequest;

export type Checkpoint = { title: string; note: string; dueInDays: number };
export type CheckpointsResult = { type: GoalType; checkpoints: Checkpoint[] };

export type PathwayStepDraft = {
  title: string;
  icon: string;
  color: CategoryColor;
  summary: string;
  challenge: string;
  reflection: string;
  minutes: number;
};
export type PathwayResult = { title: string; tagline: string; icon: string; color: CategoryColor; steps: PathwayStepDraft[] };

// ---- JSON schemas Claude's answer must follow (structured outputs) ----

const str = { type: 'string' } as const;

export const checkpointsSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['type', 'checkpoints'],
  properties: {
    type: { type: 'string', enum: [...GOAL_TYPES] },
    checkpoints: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'note', 'dueInDays'],
        properties: { title: str, note: str, dueInDays: { type: 'integer' } },
      },
    },
  },
} as const;

export const pathwaySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'tagline', 'icon', 'color', 'steps'],
  properties: {
    title: str,
    tagline: str,
    icon: { type: 'string', enum: [...STEP_ICONS] },
    color: { type: 'string', enum: [...STEP_COLORS] },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'icon', 'color', 'summary', 'challenge', 'reflection', 'minutes'],
        properties: {
          title: str,
          icon: { type: 'string', enum: [...STEP_ICONS] },
          color: { type: 'string', enum: [...STEP_COLORS] },
          summary: str,
          challenge: str,
          reflection: str,
          minutes: { type: 'integer' },
        },
      },
    },
  },
} as const;

// ---- Checkers. Anything off-shape is rejected or trimmed, never trusted. ----

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
};
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | null =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : null;
const clampInt = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null;

/** Server side: checks a request body from the app. */
export function parseCoachRequest(v: unknown): CoachRequest | null {
  if (!isObj(v) || !isObj(v.profile)) return null;
  const ageRange = oneOf(v.profile.ageRange, AGE_RANGES);
  const focus = oneOf(v.profile.focus, FOCUS_AREAS);
  if (!ageRange || !focus) return null;
  const profile = { ageRange, focus };

  if (v.kind === 'checkpoints' && isObj(v.goal)) {
    const name = text(v.goal.name, LIMITS.goal);
    const daysLeft = clampInt(v.goal.daysLeft, 1, LIMITS.maxHorizonDays);
    if (!name || daysLeft === null) return null;
    const existing = (Array.isArray(v.goal.existing) ? v.goal.existing : [])
      .slice(0, LIMITS.existing)
      .filter(isObj)
      .map((m) => ({ title: text(m.title, LIMITS.checkpoint), done: m.done === true }))
      .filter((m): m is { title: string; done: boolean } => m.title !== null);
    const type = oneOf(v.goal.type, GOAL_TYPES) ?? undefined;
    return { kind: 'checkpoints', profile, goal: { name, type, daysLeft, existing } };
  }
  if (v.kind === 'pathway') {
    const idea = text(v.idea, LIMITS.idea);
    return idea ? { kind: 'pathway', profile, idea } : null;
  }
  return null;
}

/** Both sides: checks a checkpoints answer and fits due days inside the goal's horizon. */
export function parseCheckpoints(v: unknown, daysLeft: number): CheckpointsResult | null {
  if (!isObj(v) || !Array.isArray(v.checkpoints)) return null;
  const type = oneOf(v.type, GOAL_TYPES);
  const horizon = Math.max(1, Math.min(LIMITS.maxHorizonDays, Math.round(daysLeft)));
  const checkpoints = v.checkpoints
    .filter(isObj)
    .map((c) => ({
      title: text(c.title, LIMITS.checkpoint),
      note: text(c.note, LIMITS.note) ?? '',
      dueInDays: clampInt(c.dueInDays, 1, horizon) ?? horizon,
    }))
    .filter((c): c is Checkpoint => c.title !== null)
    .slice(0, 8)
    .sort((a, b) => a.dueInDays - b.dueInDays);
  if (!type || checkpoints.length === 0) return null;
  return { type, checkpoints };
}

/** Both sides: checks a pathway answer. */
export function parsePathway(v: unknown): PathwayResult | null {
  if (!isObj(v) || !Array.isArray(v.steps)) return null;
  const title = text(v.title, LIMITS.pathwayTitle);
  const tagline = text(v.tagline, LIMITS.tagline);
  const steps = v.steps
    .filter(isObj)
    .map((s) => ({
      title: text(s.title, LIMITS.stepTitle),
      icon: (oneOf(s.icon, STEP_ICONS) ?? 'star') as string,
      color: oneOf(s.color, STEP_COLORS) ?? 'sky',
      summary: text(s.summary, LIMITS.stepText),
      challenge: text(s.challenge, LIMITS.stepText),
      reflection: text(s.reflection, LIMITS.stepText),
      minutes: clampInt(s.minutes, 2, 60) ?? 10,
    }))
    .filter((s): s is PathwayStepDraft => !!s.title && !!s.summary && !!s.challenge && !!s.reflection)
    .slice(0, 8);
  if (!title || !tagline || steps.length < 3) return null;
  return {
    title,
    tagline,
    icon: oneOf(v.icon, STEP_ICONS) ?? steps[0].icon,
    color: oneOf(v.color, STEP_COLORS) ?? steps[0].color,
    steps,
  };
}
