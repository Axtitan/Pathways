import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { onAuthChange, pullState, pushState, refreshAuthUser, track } from '../lib/cloud';
import { celebrationsBetween, type Celebration } from '../lib/milestones';
import { syncDailyReminder } from '../lib/reminders';
import { confidenceBuilder, levelFor } from './content';
import { dayKey, streakFrom } from './dates';
import { DEFAULT_PATHWAY, parseState } from './validate';
import type {
  AgeRange,
  AppState,
  DraftMilestone,
  FocusArea,
  Goal,
  GoalType,
  JournalEntry,
  Milestone,
  Mood,
  Pathway,
  Settings,
  User,
} from './types';

/** Every AsyncStorage key the app writes starts with this, so a wipe can find them all. */
const KEY_PREFIX = 'pathways:';
const KEY = `${KEY_PREFIX}v1`;
const BACKUP_KEY = `${KEY_PREFIX}unreadable-backup`;
const storageKeyFor = (uid?: string | null) => (uid ? `${KEY}:${uid}` : KEY);

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const seen = new Set(primary.map((x) => x.id));
  return [...primary, ...secondary.filter((x) => !seen.has(x.id))];
}

function mergeStrings(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])];
}

function mergeStates(local: AppState, cloud: AppState): AppState {
  const pathwayIds = mergeStrings(
    local.pathways.map((p) => p.id),
    cloud.pathways.map((p) => p.id),
  );
  const pathways = pathwayIds.map((id) => {
    const lp = local.pathways.find((p) => p.id === id);
    const cp = cloud.pathways.find((p) => p.id === id);
    if (!lp) return cp!;
    if (!cp) return lp;
    return {
      ...lp,
      completedSteps: mergeStrings(lp.completedSteps, cp.completedSteps),
      completedAt: { ...cp.completedAt, ...lp.completedAt },
    };
  });
  const merged: AppState = {
    version: local.version,
    user: local.user ?? cloud.user,
    goals: mergeById(local.goals, cloud.goals),
    journal: {
      id: local.journal.id || cloud.journal.id,
      userId: local.user?.id ?? cloud.user?.id ?? '',
      entries: mergeById(local.journal.entries, cloud.journal.entries).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      ),
    },
    pathways,
    customPathways: mergeById(local.customPathways, cloud.customPathways),
    activePathway: local.activePathway,
    settings: local.settings,
    activityDays: mergeStrings(local.activityDays, cloud.activityDays).sort(),
    sparkReads: mergeStrings(local.sparkReads, cloud.sparkReads).sort(),
    reactions: {
      liked: mergeStrings(local.reactions.liked, cloud.reactions.liked),
      saved: mergeStrings(local.reactions.saved, cloud.reactions.saved),
    },
    xp: Math.max(local.xp, cloud.xp),
    badges: mergeStrings(local.badges, cloud.badges),
  };
  merged.badges = evaluateBadges(merged);
  return merged;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const initialState = (): AppState => ({
  version: 1,
  user: null,
  goals: [],
  journal: { id: uid(), userId: '', entries: [] },
  pathways: [],
  customPathways: [],
  activePathway: DEFAULT_PATHWAY,
  settings: { theme: 'forest', mode: 'auto', reminders: false, reminderHour: 8, reminderMinute: 0, haptics: true },
  activityDays: [],
  sparkReads: [],
  reactions: { liked: [], saved: [] },
  xp: 0,
  badges: [],
});

const XP = { spark: 5, goalCreated: 10, milestone: 10, goalCompleted: 50, journal: 15 } as const;

function evaluateBadges(s: AppState): string[] {
  const earned = new Set(s.badges);
  const streak = streakFrom(s.activityDays);
  const pw = s.pathways.find((p) => p.id === confidenceBuilder.id);
  const doneMilestones = s.goals.reduce((sum, g) => sum + g.milestones.filter((m) => m.done).length, 0);
  if (s.sparkReads.length > 0) earned.add('first-spark');
  if (s.sparkReads.length >= 7) earned.add('spark-7');
  if (s.reactions.saved.length >= 3) earned.add('spark-collector');
  if (streak >= 3) earned.add('streak-3');
  if (streak >= 7) earned.add('streak-7');
  if (streak >= 14) earned.add('streak-14');
  if (streak >= 30) earned.add('streak-30');
  if (s.goals.length > 0) earned.add('goal-setter');
  if (doneMilestones >= 5) earned.add('milestone-5');
  if (s.goals.some((g) => g.completedAt)) earned.add('goal-getter');
  if (s.journal.entries.length > 0) earned.add('first-entry');
  if (s.journal.entries.length >= 5) earned.add('journal-5');
  if (pw?.completedSteps.includes('speak-up')) earned.add('brave-voice');
  if (pw && pw.completedSteps.length === confidenceBuilder.steps.length) earned.add('pathway-done');
  if (s.customPathways.length > 0) earned.add('custom-path');
  if (levelFor(s.xp).level >= 3) earned.add('level-3');
  return [...earned];
}

/** The pathway with this id: the built-in one or one the person made. */
export function pathwayById(s: AppState, id: string): Pathway | undefined {
  return id === confidenceBuilder.id ? confidenceBuilder : s.customPathways.find((p) => p.id === id);
}

/** The pathway on the Path tab and Home, falling back to the built-in one. */
export function activePathwayOf(s: AppState): Pathway {
  return pathwayById(s, s.activePathway) ?? confidenceBuilder;
}

/** XP per step of a custom pathway: later steps are worth a little more. */
const STEP_XP = [20, 20, 25, 25, 30, 35, 40, 40];

const toMilestone = (m: string | DraftMilestone): Milestone | null => {
  const draft = typeof m === 'string' ? { title: m } : m;
  const title = draft.title.trim();
  if (!title) return null;
  const note = draft.note?.trim();
  return { id: uid(), title, done: false, ...(note ? { note } : {}), ...(draft.due ? { due: draft.due } : {}) };
};

export type NewGoal = { name: string; type: GoalType; targetDate: string; milestones: (string | DraftMilestone)[] };
export type NewPathway = Pick<Pathway, 'title' | 'tagline' | 'icon' | 'color' | 'idea'> & {
  steps: Omit<Pathway['steps'][number], 'id' | 'xp'>[];
};
export type NewEntry = { title: string; text: string; mood?: Mood; tags: string[]; prompt?: string };

type Store = {
  ready: boolean;
  state: AppState;
  streak: number;
  level: ReturnType<typeof levelFor>;
  completeOnboarding: (p: { firstName: string; ageRange: AgeRange; focus: FocusArea; goal?: NewGoal }) => void;
  markSparkRead: () => void;
  toggleReaction: (kind: 'liked' | 'saved', id: string) => void;
  addGoal: (g: NewGoal) => string;
  updateGoal: (id: string, patch: Partial<Pick<Goal, 'name' | 'type' | 'targetDate'>>) => void;
  deleteGoal: (id: string) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => { goalCompleted: boolean };
  addMilestone: (goalId: string, title: string) => void;
  /** Adds several checkpoints at once (planner suggestions). */
  addMilestones: (goalId: string, drafts: DraftMilestone[]) => void;
  /** Stitches the next step of the active pathway. */
  completeStep: (stepId: string) => { xp: number; newBadges: string[]; pathwayId: string };
  /** Saves a pathway the planner designed and makes it the active one. */
  addPathway: (p: NewPathway) => string;
  setActivePathway: (id: string) => void;
  deletePathway: (id: string) => void;
  addEntry: (e: NewEntry) => void;
  deleteEntry: (id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  /** Profile edits from Settings. Not counted as activity for the streak. */
  updateUser: (patch: Partial<Pick<User, 'firstName' | 'lastName' | 'ageRange' | 'focus'>>) => void;
  resetAll: () => Promise<void>;
  /** The next streak or patch moment waiting for its congratulations screen. */
  nextCelebration: () => Celebration | undefined;
  /** Removes and returns that moment, so it is shown once. */
  takeCelebration: (key: string) => Celebration | undefined;
  /** Patches another screen already showed (the step celebration). */
  dropBadgeCelebrations: (ids: string[]) => void;
  cloudUser: { uid: string; email: string | null; emailVerified: boolean } | null;
  authHydrating: boolean;
  pendingMerge: { uid: string; cloud: AppState; local: AppState } | null;
  resolveMerge: (choice: 'local' | 'cloud' | 'merge') => void;
  refreshCloudUser: () => Promise<boolean>;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<Store['cloudUser']>(null);
  const [authHydrating, setAuthHydrating] = useState(false);
  const [pendingMerge, setPendingMerge] = useState<Store['pendingMerge']>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  // Celebrations wait here until the person is somewhere calm enough to see them.
  // Keys are deterministic, so React re-running an update can't queue one twice.
  const queue = useRef<Celebration[]>([]);
  const queued = useRef(new Set<string>());

  // Load
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(async (raw) => {
        if (!raw) return;
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = undefined;
        }
        const result = parseState(parsed, initialState());
        if (result.ok) {
          setState(result.state);
          return;
        }
        // Unreadable or from a newer app version: start fresh rather than crash,
        // but keep the original so nothing is destroyed. "Delete all my data"
        // still removes it (same prefix).
        await AsyncStorage.setItem(BACKUP_KEY, raw).catch(() => {});
        if (__DEV__) console.warn('[store] saved data could not be loaded:', result.reason);
      })
      .catch(() => {})
      .finally(() => setReady(true));
    track('app_open');
  }, []);

  // Persist locally (uid-scoped when signed in) and to the cloud when verified & resolved.
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      const targetKey = storageKeyFor(cloudUser?.uid);
      // No profile means nothing worth keeping (fresh install, or just wiped):
      // don't write an empty state back after "Delete all my data".
      if (!state.user) {
        AsyncStorage.removeItem(targetKey).catch(() => {});
        return;
      }
      AsyncStorage.setItem(targetKey, JSON.stringify(state)).catch(() => {});
      if (cloudUser && cloudUser.emailVerified && !pendingMerge) {
        pushState(cloudUser.uid, state).catch(() => {});
      }
    }, 250);
    return () => clearTimeout(t);
  }, [state, ready, cloudUser, pendingMerge]);

  // Cloud account (only when Firebase is configured)
  useEffect(
    () =>
      onAuthChange(async (u) => {
        setCloudUser(u ? { uid: u.uid, email: u.email, emailVerified: u.emailVerified } : null);
        if (!u) {
          setPendingMerge(null);
          setAuthHydrating(false);
          return;
        }
        setAuthHydrating(true);
        try {
          // Load uid-scoped local cache if the current state is empty.
          let localState = stateRef.current;
          if (!localState.user) {
            const cachedRaw = await AsyncStorage.getItem(storageKeyFor(u.uid)).catch(() => null);
            if (cachedRaw) {
              try {
                const cached = parseState(JSON.parse(cachedRaw), initialState());
                if (cached.ok && cached.state.user) {
                  localState = cached.state;
                  setState(cached.state);
                }
              } catch {
                // Ignore unreadable uid cache and fall back to cloud.
              }
            }
          }
          const remote = await pullState(u.uid).catch(() => null);
          // Cloud data gets the same validation as local data before it's used.
          const result = remote == null ? null : parseState(remote, initialState());
          if (result && !result.ok && __DEV__) console.warn('[store] cloud data rejected:', result.reason);
          if (result?.ok && result.state.user) {
            const cloud = result.state;
            const cloudProfile = result.state.user;
            if (!localState.user) {
              setState(cloud);
            } else if (localState.user.id !== cloudProfile.id) {
              // Both device data and account data exist from different profiles:
              // ask the user before overwriting either side (F-1).
              setPendingMerge({ uid: u.uid, cloud, local: localState });
            }
          }
        } finally {
          setAuthHydrating(false);
        }
      }),
    [],
  );

  const clone = <T,>(v: T): T =>
    typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v));

  const mutate = useCallback((fn: (draft: AppState) => void) => {
    setState((prev) => {
      const draft = clone(prev);
      fn(draft);
      const today = dayKey();
      if (!draft.activityDays.includes(today)) draft.activityDays.push(today);
      draft.badges = evaluateBadges(draft);
      for (const c of celebrationsBetween(prev, draft)) {
        if (queued.current.has(c.key)) continue;
        queued.current.add(c.key);
        queue.current.push(c);
      }
      return draft;
    });
  }, []);

  const addGoalTo = (d: AppState, g: NewGoal) => {
    const id = uid();
    d.goals.unshift({
      id,
      userId: d.user?.id ?? '',
      name: g.name.trim(),
      type: g.type,
      startDate: new Date().toISOString(),
      targetDate: g.targetDate,
      milestones: g.milestones.map(toMilestone).filter((m): m is Milestone => m !== null),
    });
    d.xp += XP.goalCreated;
    return id;
  };

  const streak = useMemo(() => streakFrom(state.activityDays), [state.activityDays]);
  const level = useMemo(() => levelFor(state.xp), [state.xp]);

  const store = useMemo<Store>(() => {
    return {
      ready,
      state,
      streak,
      level,
      cloudUser,
      authHydrating,
      pendingMerge,
      resolveMerge: (choice) => {
        if (!pendingMerge) return;
        const next =
          choice === 'cloud'
            ? pendingMerge.cloud
            : choice === 'local'
              ? pendingMerge.local
              : mergeStates(pendingMerge.local, pendingMerge.cloud);
        setState(next);
        setPendingMerge(null);
      },
      refreshCloudUser: async () => {
        const refreshed = await refreshAuthUser().catch(() => null);
        if (refreshed) {
          setCloudUser({ uid: refreshed.uid, email: refreshed.email, emailVerified: refreshed.emailVerified });
          return refreshed.emailVerified;
        }
        return false;
      },
      completeOnboarding: ({ firstName, ageRange, focus, goal }) => {
        mutate((d) => {
          const id = uid();
          d.user = { id, firstName: firstName.trim(), ageRange, focus, createdAt: new Date().toISOString() };
          d.journal.userId = id;
          d.pathways = [
            { id: confidenceBuilder.id, userId: id, title: confidenceBuilder.title, completedSteps: [], startedAt: new Date().toISOString() },
          ];
          if (goal) addGoalTo(d, goal);
        });
        track('onboarding_completed', { focus, ageRange, withGoal: Boolean(goal) });
        if (goal) track('goal_created', { type: goal.type, source: 'onboarding' });
      },
      markSparkRead: () => {
        if (state.sparkReads.includes(dayKey())) return;
        mutate((d) => {
          d.sparkReads.push(dayKey());
          d.xp += XP.spark;
        });
        track('spark_viewed');
      },
      toggleReaction: (kind, id) => {
        mutate((d) => {
          const list = d.reactions[kind];
          const i = list.indexOf(id);
          if (i >= 0) list.splice(i, 1);
          else list.push(id);
        });
        if (kind === 'liked') track('spark_liked', { id });
      },
      addGoal: (g) => {
        let id = '';
        mutate((d) => {
          id = addGoalTo(d, g);
        });
        track('goal_created', { type: g.type, source: 'goals' });
        return id;
      },
      updateGoal: (id, patch) =>
        mutate((d) => {
          const g = d.goals.find((x) => x.id === id);
          if (g) Object.assign(g, patch);
        }),
      deleteGoal: (id) =>
        mutate((d) => {
          d.goals = d.goals.filter((g) => g.id !== id);
        }),
      toggleMilestone: (goalId, milestoneId) => {
        const goal = state.goals.find((g) => g.id === goalId);
        const willComplete =
          !!goal &&
          !goal.completedAt &&
          goal.milestones.every((m) => (m.id === milestoneId ? !m.done : m.done));
        mutate((d) => {
          const g = d.goals.find((x) => x.id === goalId);
          const m = g?.milestones.find((x) => x.id === milestoneId);
          if (!g || !m) return;
          m.done = !m.done;
          d.xp += m.done ? XP.milestone : -XP.milestone;
          const allDone = g.milestones.length > 0 && g.milestones.every((x) => x.done);
          if (allDone && !g.completedAt) {
            g.completedAt = new Date().toISOString();
            d.xp += XP.goalCompleted;
          } else if (!allDone && g.completedAt) {
            g.completedAt = undefined;
            d.xp -= XP.goalCompleted;
          }
        });
        if (willComplete) track('goal_completed', { type: goal!.type });
        return { goalCompleted: willComplete };
      },
      addMilestone: (goalId, title) =>
        mutate((d) => {
          const g = d.goals.find((x) => x.id === goalId);
          if (!g || !title.trim()) return;
          g.milestones.push({ id: uid(), title: title.trim(), done: false });
          if (g.completedAt) {
            g.completedAt = undefined;
            d.xp -= XP.goalCompleted;
          }
        }),
      addMilestones: (goalId, drafts) =>
        mutate((d) => {
          const g = d.goals.find((x) => x.id === goalId);
          if (!g) return;
          const added = drafts.map(toMilestone).filter((m): m is Milestone => m !== null);
          if (!added.length) return;
          g.milestones.push(...added);
          if (g.completedAt) {
            g.completedAt = undefined;
            d.xp -= XP.goalCompleted;
          }
        }),
      addPathway: (p) => {
        const id = `custom-${uid()}`;
        mutate((d) => {
          d.customPathways.unshift({
            id,
            title: p.title,
            tagline: p.tagline,
            icon: p.icon,
            color: p.color,
            idea: p.idea,
            createdAt: new Date().toISOString(),
            steps: p.steps.map((s, i) => ({ ...s, id: `s${i + 1}`, xp: STEP_XP[i] ?? 40 })),
          });
          d.customPathways = d.customPathways.slice(0, 20);
          d.activePathway = id;
        });
        track('pathway_created', { steps: p.steps.length });
        return id;
      },
      setActivePathway: (id) =>
        setState((prev) => (pathwayById(prev, id) ? { ...prev, activePathway: id } : prev)),
      deletePathway: (id) =>
        setState((prev) => ({
          ...prev,
          customPathways: prev.customPathways.filter((p) => p.id !== id),
          pathways: prev.pathways.filter((p) => p.id !== id),
          activePathway: prev.activePathway === id ? DEFAULT_PATHWAY : prev.activePathway,
        })),
      completeStep: (stepId) => {
        const def = activePathwayOf(state);
        const step = def.steps.find((s) => s.id === stepId);
        const apply = (d: AppState) => {
          let pw = d.pathways.find((p) => p.id === def.id);
          if (!pw) {
            pw = { id: def.id, userId: d.user?.id ?? '', title: def.title, completedSteps: [], startedAt: new Date().toISOString() };
            d.pathways.push(pw);
          }
          if (!step || pw.completedSteps.includes(stepId)) return;
          pw.completedSteps.push(stepId);
          pw.completedAt = { ...pw.completedAt, [stepId]: new Date().toISOString() };
          d.xp += step.xp;
        };
        // Work out the newly earned badges up front for the celebration screen
        // (React applies the state update later).
        const preview: AppState = JSON.parse(JSON.stringify(state));
        apply(preview);
        const before = new Set(state.badges);
        const newBadges = evaluateBadges(preview).filter((b) => !before.has(b));
        mutate(apply);
        track('pathway_step_completed', { pathway: def.id.startsWith('custom-') ? 'custom' : def.id, step: stepId });
        return { xp: step?.xp ?? 0, newBadges, pathwayId: def.id };
      },
      addEntry: (e) => {
        mutate((d) => {
          const entry: JournalEntry = {
            id: uid(),
            journalId: d.journal.id,
            title: e.title.trim() || 'Untitled reflection',
            text: e.text.trim(),
            createdAt: new Date().toISOString(),
            tags: e.tags,
            mood: e.mood,
            prompt: e.prompt,
          };
          d.journal.entries.unshift(entry);
          d.xp += XP.journal;
        });
        track('journal_entry_saved', { mood: e.mood ?? 'none', tags: e.tags.length });
      },
      deleteEntry: (id) =>
        mutate((d) => {
          d.journal.entries = d.journal.entries.filter((x) => x.id !== id);
        }),
      setSettings: (patch) =>
        setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } })),
      updateUser: (patch) => setState((prev) => (prev.user ? { ...prev, user: { ...prev.user, ...patch } } : prev)),
      nextCelebration: () => queue.current[0],
      takeCelebration: (key) => {
        const i = queue.current.findIndex((c) => c.key === key);
        return i < 0 ? undefined : queue.current.splice(i, 1)[0];
      },
      dropBadgeCelebrations: (ids) => {
        queue.current = queue.current
          .filter((c) => !(c.kind === 'badge' && ids.includes(c.id)))
          .map((c) => (c.kind === 'streak' && c.badge && ids.includes(c.badge) ? { ...c, badge: undefined } : c));
      },
      resetAll: async () => {
        queue.current = [];
        // Erase every key the app owns (state, queued feedback, anything added
        // later under the prefix), not just the main state key.
        const keys = await AsyncStorage.getAllKeys().catch(() => [] as readonly string[]);
        const ours = keys.filter((k) => k.startsWith(KEY_PREFIX));
        await AsyncStorage.multiRemove(ours.length ? [...ours] : [KEY]).catch(() => AsyncStorage.removeItem(KEY));
        await syncDailyReminder(false, 0, 0).catch(() => {});
        setPendingMerge(null);
        setState(initialState());
      },
    };
  }, [state, ready, cloudUser, authHydrating, pendingMerge, mutate, streak, level]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
