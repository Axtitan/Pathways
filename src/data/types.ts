// Data models — follow the brief (User, Goal, Journal, Journal Entry, Career Pathway).
import type { CategoryColor, ModePreference, ThemeName } from '../theme/tokens';

export type AgeRange = '13-15' | '16-18' | '19-24' | '25+';
export type FocusArea = 'confidence' | 'career' | 'skill' | 'calm';

export type User = {
  id: string;
  firstName: string;
  lastName?: string;
  email?: string; // only set when the user creates a cloud account
  ageRange: AgeRange;
  focus: FocusArea;
  createdAt: string;
};

export type GoalType = 'fitness' | 'career' | 'learning' | 'wellbeing' | 'money' | 'creative';

export type Milestone = {
  id: string;
  title: string;
  done: boolean;
  /** One line on how to do it or what counts as done (from the planner). */
  note?: string;
  /** ISO date it should be done by. */
  due?: string;
};

/** A checkpoint before it belongs to a goal: typed by hand or suggested by the planner. */
export type DraftMilestone = { title: string; note?: string; due?: string };

export type Goal = {
  id: string;
  userId: string;
  name: string;
  type: GoalType;
  startDate: string; // ISO date
  targetDate: string; // ISO date
  milestones: Milestone[];
  completedAt?: string;
};

export type Mood = 'great' | 'good' | 'okay' | 'low' | 'stressed';

export type JournalEntry = {
  id: string;
  journalId: string;
  title: string;
  text: string;
  createdAt: string;
  tags: string[];
  mood?: Mood;
  prompt?: string;
};

export type Journal = { id: string; userId: string; entries: JournalEntry[] };

export type PathwayStep = {
  id: string;
  title: string;
  icon: string;
  color: CategoryColor;
  summary: string;
  challenge: string;
  reflection: string;
  minutes: number;
  xp: number;
};

export type Pathway = {
  id: string;
  title: string;
  tagline: string;
  color: CategoryColor;
  icon: string;
  steps: PathwayStep[];
  /** Only on pathways the person made: what they asked for, and when. */
  idea?: string;
  createdAt?: string;
};

/** Progress through a guided pathway ("Career Pathway" in the brief's model). */
export type PathwayProgress = {
  id: string; // pathway id, e.g. 'confidence-builder'
  userId: string;
  title: string;
  completedSteps: string[]; // step ids, in order
  completedAt?: Record<string, string>; // step id → ISO time
  targetDate?: string;
  startedAt: string;
};

export type Settings = {
  theme: ThemeName;
  mode: ModePreference;
  reminders: boolean;
  reminderHour: number;
  reminderMinute: number;
  /** Little taps of vibration on presses and wins. */
  haptics: boolean;
};

export type SparkReaction = { liked: string[]; saved: string[] };

export type AppState = {
  version: 1;
  user: User | null;
  goals: Goal[];
  journal: Journal;
  pathways: PathwayProgress[];
  /** Pathways the person designed with the planner. */
  customPathways: Pathway[];
  /** The pathway shown on the Path tab and Home. */
  activePathway: string;
  settings: Settings;
  activityDays: string[]; // yyyy-mm-dd days with any activity → streaks
  sparkReads: string[]; // yyyy-mm-dd days the daily spark was opened
  reactions: SparkReaction;
  xp: number;
  badges: string[];
};

export const goalTypeMeta: Record<GoalType, { label: string; color: CategoryColor; icon: string }> = {
  fitness: { label: 'Fitness', color: 'teal', icon: 'flame' },
  career: { label: 'Career', color: 'sky', icon: 'route' },
  learning: { label: 'Learning', color: 'lavender', icon: 'book' },
  wellbeing: { label: 'Wellbeing', color: 'pink', icon: 'heart' },
  money: { label: 'Money', color: 'sunshine', icon: 'star' },
  creative: { label: 'Creative', color: 'coral', icon: 'pencil' },
};

export const moodMeta: Record<Mood, { label: string; emoji: string; color: CategoryColor }> = {
  great: { label: 'Great', emoji: '😄', color: 'sunshine' },
  good: { label: 'Good', emoji: '🙂', color: 'green' },
  okay: { label: 'Okay', emoji: '😐', color: 'sky' },
  low: { label: 'Low', emoji: '😔', color: 'lavender' },
  stressed: { label: 'Stressed', emoji: '😤', color: 'coral' },
};
