import type { CategoryColor } from '../theme/tokens';
import type { FocusArea, GoalType, Pathway } from './types';

export type SparkCard = {
  id: string;
  kind: 'quote' | 'affirmation' | 'advice';
  text: string;
  author?: string;
  emoji: string;
};

const quotes: Omit<SparkCard, 'kind'>[] = [
  { id: 'q1', text: "You don't have to be great to start, but you have to start to be great.", author: 'Zig Ziglar', emoji: '🚀' },
  { id: 'q2', text: 'It always seems impossible until it is done.', author: 'Nelson Mandela', emoji: '🌍' },
  { id: 'q3', text: 'Believe you can and you are halfway there.', author: 'Theodore Roosevelt', emoji: '✨' },
  { id: 'q4', text: 'The expert in anything was once a beginner.', author: 'Helen Hayes', emoji: '🌱' },
  { id: 'q5', text: 'Do what you can, with what you have, where you are.', author: 'Theodore Roosevelt', emoji: '💪' },
  { id: 'q6', text: 'Act as if what you do makes a difference. It does.', author: 'William James', emoji: '🌟' },
  { id: 'q7', text: 'You are braver than you believe and stronger than you seem.', author: 'A. A. Milne', emoji: '🦁' },
];

const affirmations: Omit<SparkCard, 'kind'>[] = [
  { id: 'a1', text: 'I am allowed to take up space and share my ideas.', emoji: '🙌' },
  { id: 'a2', text: 'Small steps still move me forward.', emoji: '👣' },
  { id: 'a3', text: 'Mistakes mean I am learning, not failing.', emoji: '🧠' },
  { id: 'a4', text: 'My voice matters, even when it shakes.', emoji: '🎤' },
  { id: 'a5', text: 'I am proud of how far I have come.', emoji: '🏔️' },
  { id: 'a6', text: 'I can do hard things, one at a time.', emoji: '🔥' },
  { id: 'a7', text: 'I get to decide what success looks like for me.', emoji: '🎯' },
];

const advice: Omit<SparkCard, 'kind'>[] = [
  { id: 'd1', text: 'Feeling stuck? Shrink the task until it takes 2 minutes, then do just that.', emoji: '⏱️' },
  { id: 'd2', text: 'Before a big moment, breathe in for 4, hold for 4, out for 6. Your body calms your mind.', emoji: '🌬️' },
  { id: 'd3', text: 'Write down one thing you did well today. Confidence is built from evidence.', emoji: '📝' },
  { id: 'd4', text: 'Ask one person about their job this week. Careers are discovered through conversations.', emoji: '💬' },
  { id: 'd5', text: 'Compare yourself to who you were last month, not to someone else today.', emoji: '📈' },
  { id: 'd6', text: 'Put your phone in another room for one focused 25-minute sprint.', emoji: '📵' },
  { id: 'd7', text: 'Say yes to one thing that scares you a little. That is where growth lives.', emoji: '🌈' },
];

export function dayIndex(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

/** Three swipeable cards for the day: quote → affirmation → mini advice. */
export function sparksForDay(date = new Date()): SparkCard[] {
  const i = dayIndex(date);
  return [
    { ...quotes[i % quotes.length], kind: 'quote' },
    { ...affirmations[(i + 2) % affirmations.length], kind: 'affirmation' },
    { ...advice[(i + 4) % advice.length], kind: 'advice' },
  ];
}

export const journalPrompts = [
  'What does success mean to you right now?',
  'What is one thing you did today that took courage?',
  'Who inspires you, and what do you admire about them?',
  'What would you try if you knew you could not fail?',
  'What is something you are proud of this week?',
  'When do you feel most like yourself?',
  'What is one worry you can let go of today?',
  'What skill would you love to be known for in five years?',
];

export function promptForDay(offset = 0, date = new Date()) {
  return journalPrompts[(dayIndex(date) + offset) % journalPrompts.length];
}

export type { Pathway, PathwayStep } from './types';

export const confidenceBuilder: Pathway = {
  id: 'confidence-builder',
  title: 'Confidence Builder',
  tagline: '6 small steps to find your voice and back yourself.',
  color: 'coral',
  icon: 'megaphone',
  steps: [
    {
      id: 'strengths',
      title: 'Know your strengths',
      icon: 'star',
      color: 'sunshine',
      summary: 'Confidence starts with knowing what you are already good at.',
      challenge: 'List 3 things you are good at. Ask a friend or family member to add one more.',
      reflection: 'Which strength surprised you the most, and why?',
      minutes: 5,
      xp: 20,
    },
    {
      id: 'wins',
      title: 'Celebrate small wins',
      icon: 'trophy',
      color: 'teal',
      summary: 'Noticing progress trains your brain to expect more of it.',
      challenge: 'Tonight, write down 3 small wins from today, however tiny.',
      reflection: 'How did it feel to notice your wins?',
      minutes: 5,
      xp: 20,
    },
    {
      id: 'speak-up',
      title: 'Speak up',
      icon: 'megaphone',
      color: 'coral',
      summary: 'Your ideas deserve to be heard.',
      challenge: 'Share one idea out loud today: in class, at home, or with a friend. Notice how it feels.',
      reflection: 'What happened when you spoke up? How did your body feel before and after?',
      minutes: 5,
      xp: 20,
    },
    {
      id: 'role-models',
      title: 'Learn from role models',
      icon: 'users',
      color: 'sky',
      summary: 'Everyone you admire was once where you are.',
      challenge: 'Pick someone you admire. Watch or read 10 minutes about how they started.',
      reflection: 'What is one habit of theirs you could try this week?',
      minutes: 10,
      xp: 25,
    },
    {
      id: 'challenge',
      title: 'Challenge yourself',
      icon: 'mountain',
      color: 'lavender',
      summary: 'Growth lives just outside your comfort zone.',
      challenge: 'Do one thing today that feels 10% scary: join a club, ask a question, try something new.',
      reflection: 'What did you learn about yourself by stretching a little?',
      minutes: 15,
      xp: 30,
    },
    {
      id: 'own-story',
      title: 'Own your story',
      icon: 'sparkle',
      color: 'pink',
      summary: 'You get to tell the story of who you are becoming.',
      challenge: 'Write 3 sentences that start with "I am someone who…". Read them out loud.',
      reflection: 'Which sentence feels most true? Which one do you want to grow into?',
      minutes: 10,
      xp: 40,
    },
  ],
};

export const comingSoonPathways = [
  { id: 'career-explorer', title: 'Career Explorer', icon: 'route', color: 'sky' as CategoryColor },
  { id: 'calm-mind', title: 'Calm Mind', icon: 'heart', color: 'teal' as CategoryColor },
];

export const focusMeta: Record<FocusArea, { label: string; icon: string; color: CategoryColor }> = {
  confidence: { label: 'Boost my confidence', icon: 'megaphone', color: 'coral' },
  career: { label: 'Find my career path', icon: 'route', color: 'sky' },
  skill: { label: 'Learn a new skill', icon: 'zap', color: 'lavender' },
  calm: { label: 'Feel calm & focused', icon: 'heart', color: 'teal' },
};

export const suggestedGoals: Record<FocusArea, { name: string; type: GoalType; milestones: string[] }[]> = {
  confidence: [
    { name: 'Speak up once in every class', type: 'wellbeing', milestones: ['Try it in 1 class', 'Try it in 3 classes', 'Do it for a full week'] },
    { name: 'Try out for a club or team', type: 'creative', milestones: ['Pick a club', 'Go to one meeting', 'Sign up'] },
  ],
  career: [
    { name: 'Explore 3 careers I am curious about', type: 'career', milestones: ['Pick 3 careers', 'Watch a "day in the life" video for each', 'Talk to someone in one of them'] },
    { name: 'Build my first portfolio or CV', type: 'career', milestones: ['Collect my best work', 'Write a short bio', 'Share it with a mentor'] },
  ],
  skill: [
    { name: 'Learn the basics of coding', type: 'learning', milestones: ['Pick a free course', 'Finish lesson 1', 'Build something tiny'] },
    { name: 'Read one book this month', type: 'learning', milestones: ['Choose the book', 'Read the first half', 'Finish it'] },
  ],
  calm: [
    { name: 'Meditate 5 minutes a day', type: 'wellbeing', milestones: ['3 days in a row', '7 days in a row', '14 days in a row'] },
    { name: 'Run a 5K', type: 'fitness', milestones: ['Run 1K without stopping', 'Run 3K', 'Run the full 5K'] },
  ],
};

export const levels = [
  { min: 0, name: 'Starter' },
  { min: 100, name: 'Rising Star' },
  { min: 250, name: 'Trailblazer' },
  { min: 450, name: 'Pathfinder' },
  { min: 700, name: 'Leader' },
];

export function levelFor(xp: number) {
  let idx = 0;
  levels.forEach((l, i) => {
    if (xp >= l.min) idx = i;
  });
  const next = levels[idx + 1];
  return {
    level: idx + 1,
    name: levels[idx].name,
    floor: levels[idx].min,
    next: next?.min ?? levels[idx].min,
    progress: next ? (xp - levels[idx].min) / (next.min - levels[idx].min) : 1,
  };
}

export const badgeCatalog: { id: string; title: string; icon: string; color: CategoryColor; hint: string }[] = [
  { id: 'first-spark', title: 'First Spark', icon: 'sparkle', color: 'sunshine', hint: 'Open your first Daily Spark' },
  { id: 'spark-7', title: 'Spark Keeper', icon: 'sun', color: 'sunshine', hint: 'Read Daily Sparks on 7 days' },
  { id: 'spark-collector', title: 'Curator', icon: 'bookmark', color: 'pink', hint: 'Save 3 Daily Sparks' },
  { id: 'streak-3', title: '3-Day Streak', icon: 'flame', color: 'coral', hint: 'Show up 3 days in a row' },
  { id: 'streak-7', title: '7-Day Streak', icon: 'flame', color: 'coral', hint: 'Show up 7 days in a row' },
  { id: 'streak-14', title: 'Two-Week Flame', icon: 'flame', color: 'coral', hint: 'Show up 14 days in a row' },
  { id: 'streak-30', title: 'Unstoppable', icon: 'star', color: 'sunshine', hint: 'Show up 30 days in a row' },
  { id: 'goal-setter', title: 'Goal Setter', icon: 'target', color: 'sky', hint: 'Create your first goal' },
  { id: 'milestone-5', title: 'Step by Step', icon: 'check', color: 'teal', hint: 'Check off 5 goal checkpoints' },
  { id: 'goal-getter', title: 'Goal Getter', icon: 'trophy', color: 'teal', hint: 'Complete a goal' },
  { id: 'first-entry', title: 'Deep Thinker', icon: 'book', color: 'lavender', hint: 'Write your first journal entry' },
  { id: 'journal-5', title: 'Storyteller', icon: 'pencil', color: 'lavender', hint: 'Write 5 journal entries' },
  { id: 'brave-voice', title: 'Brave Voice', icon: 'megaphone', color: 'coral', hint: 'Complete "Speak up"' },
  { id: 'pathway-done', title: 'Confident', icon: 'award', color: 'pink', hint: 'Finish Confidence Builder' },
  { id: 'custom-path', title: 'Pathmaker', icon: 'route', color: 'sky', hint: 'Design your own pathway' },
  { id: 'level-3', title: 'Trailblazer', icon: 'zap', color: 'lavender', hint: 'Reach Level 3 (250 XP)' },
];
