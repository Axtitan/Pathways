import { useLocalSearchParams, router } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, View } from 'react-native';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Button, Card, Screen, SectionHeader, T, tap } from '../../components/ui';
import { promptForDay } from '../../data/content';
import { relativeDay } from '../../data/dates';
import { useStore } from '../../data/store';
import { useSingleFlight } from '../../lib/useSingleFlight';
import { moodMeta, type JournalEntry, type Mood } from '../../data/types';
import { useTheme } from '../../theme/ThemeProvider';
import { alpha } from '../../theme/tokens';

const tagOptions = ['confidence', 'school', 'friends', 'family', 'goals', 'career', 'gratitude'];
const tagColors = ['coral', 'sky', 'pink', 'teal', 'lavender', 'sunshine', 'green'] as const;

const JournalEntryRow = memo(function JournalEntryRow({
  entry,
  expanded,
  onToggle,
  onDelete,
}: {
  entry: JournalEntry;
  expanded: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { colors, cat } = useTheme();
  const meta = entry.mood ? moodMeta[entry.mood] : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={() => onToggle(entry.id)}
    >
      <Card style={{ flexDirection: 'row', gap: 14, alignItems: expanded ? 'flex-start' : 'center', padding: 14, borderRadius: 20 }}>
        <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: alpha(meta ? cat[meta.color] : colors.primary, 0.16), alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontSize: 22, lineHeight: 28 }}>{meta?.emoji ?? '📝'}</T>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="bodyStrong">{entry.title}</T>
          <T v="caption" c="muted" numberOfLines={expanded ? undefined : 1}>
            {relativeDay(entry.createdAt)} · {expanded ? '' : entry.text}
          </T>
          {expanded ? (
            <>
              {entry.prompt ? (
                <T v="caption" color={cat.lavender}>
                  {entry.prompt}
                </T>
              ) : null}
              <T c="muted">{entry.text}</T>
              {entry.tags.length ? (
                <T v="caption" c="primary">
                  {entry.tags.map((t) => `#${t}`).join('  ')}
                </T>
              ) : null}
              <Pressable onPress={() => onDelete(entry.id)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <Icon name="trash" size={14} color={cat.coral} />
                <T v="caption" color={cat.coral}>
                  Delete entry
                </T>
              </Pressable>
            </>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
});

export default function Journal() {
  const { colors, cat } = useTheme();
  const { state, addEntry, deleteEntry } = useStore();
  const params = useLocalSearchParams<{ prompt?: string }>();
  const [offset, setOffset] = useState(0);
  const [customPrompt, setCustomPrompt] = useState<string | undefined>(params.prompt);
  const [mood, setMood] = useState<Mood | undefined>();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  // A new prompt passed in (e.g. "Reflect in journal" from a celebration)
  // replaces the current one. Adjusted during render rather than in an effect.
  const [promptParam, setPromptParam] = useState(params.prompt);
  if (params.prompt !== promptParam) {
    setPromptParam(params.prompt);
    if (params.prompt) setCustomPrompt(params.prompt);
  }

  const prompt = customPrompt ?? promptForDay(offset);
  const entries = state.journal.entries;
  const recentEntries = useMemo(() => entries.slice(0, 20), [entries]);
  const toggleEntry = useCallback((id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen((cur) => (cur === id ? null : id));
  }, []);

  const save = () => {
    if (!text.trim()) return;
    tap('success');
    addEntry({ title, text, mood, tags, prompt });
    setTitle('');
    setText('');
    setTags([]);
    setMood(undefined);
    setCustomPrompt(undefined);
    if (params.prompt) router.setParams({ prompt: undefined });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };
  const [saveOnce, saving] = useSingleFlight(save);

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <T v="display" accessibilityRole="header">
          Journal
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="lock" size={14} color={colors.muted} />
          <T v="label" c="muted">
            Your calm space. Only you can see this.
          </T>
        </View>
      </View>

      <View
        style={{
          backgroundColor: colors.inkBg,
          borderRadius: 24,
          padding: 20,
          gap: 16,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <T v="quote" color={colors.inkText}>
          {prompt}
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="caption" color={colors.inkMuted}>
            {customPrompt ? 'Pathway reflection' : "Today's prompt"}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show another prompt"
            hitSlop={8}
            onPress={() => {
              tap();
              setCustomPrompt(undefined);
              setOffset((o) => o + 1);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 99,
              backgroundColor: alpha(colors.inkMuted, 0.14),
            }}
          >
            <Icon name="refresh" size={13} color={colors.inkText} />
            <T v="caption" color={colors.inkText}>
              New prompt
            </T>
          </Pressable>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <T v="label" c="muted">
          How are you feeling?
        </T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }} accessibilityRole="radiogroup">
          {(Object.keys(moodMeta) as Mood[]).map((m) => {
            const meta = moodMeta[m];
            const c = cat[meta.color];
            const sel = mood === m;
            return (
              <Pressable
                key={m}
                accessibilityRole="radio"
                accessibilityLabel={meta.label}
                accessibilityState={{ selected: sel }}
                onPress={() => {
                  tap();
                  setMood(sel ? undefined : m);
                }}
                style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 4 }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: sel ? c : 'transparent',
                    borderWidth: sel ? 0 : 1.5,
                    borderStyle: sel ? 'solid' : 'dashed',
                    borderColor: colors.border,
                  }}
                >
                  {sel ? (
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        borderWidth: 1,
                        borderStyle: 'dashed',
                        borderColor: alpha(colors.bg, 0.35),
                      }}
                    />
                  ) : (
                    <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c }} />
                  )}
                </View>
                <T v="caption" color={sel ? c : colors.muted}>
                  {meta.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Card style={{ padding: 18, borderRadius: 24, gap: 12 }}>
        <Field placeholder="Title (optional)" value={title} onChangeText={setTitle} maxLength={60} style={{ backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 0, paddingVertical: 4, fontSize: 18 }} />
        <Field
          placeholder="Start writing… there are no wrong answers."
          value={text}
          onChangeText={setText}
          multiline
          maxLength={2000}
          style={{ backgroundColor: 'transparent', borderWidth: 0, paddingHorizontal: 0, paddingVertical: 0, minHeight: 120 }}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {tagOptions.map((t, i) => {
            const c = cat[tagColors[i]];
            const sel = tags.includes(t);
            return (
              <Pressable
                key={t}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: sel }}
                onPress={() => setTags((all) => (sel ? all.filter((x) => x !== t) : [...all, t]))}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 99,
                  backgroundColor: sel ? c : colors.surface2,
                }}
              >
                <T v="caption" color={sel ? colors.bg : colors.muted}>
                  #{t}
                </T>
              </Pressable>
            );
          })}
        </View>
        <T v="caption" c="muted" style={{ textAlign: 'right' }}>
          {text.trim() ? text.trim().split(/\s+/).length : 0} words
        </T>
      </Card>

      {saved ? (
        <Card tint={colors.primary} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="check" size={20} color={colors.primary} strokeWidth={3} />
          <T v="bodyStrong" style={{ flex: 1 }}>
            Saved. +15 XP for showing up for yourself.
          </T>
        </Card>
      ) : (
        <Button label="Save entry" icon={null} disabled={!text.trim() || saving} onPress={saveOnce} />
      )}

      <SectionHeader title="Recent entries" action={entries.length ? `${entries.length} total` : undefined} />
      {entries.length === 0 ? (
        <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 28 }}>
          <Icon name="book" size={32} color={cat.lavender} />
          <T v="label" c="muted" center>
            Your reflections will show up here.
          </T>
        </Card>
      ) : (
        recentEntries.map((e) => (
          <JournalEntryRow
            key={e.id}
            entry={e}
            expanded={open === e.id}
            onToggle={toggleEntry}
            onDelete={deleteEntry}
          />
        ))
      )}
    </Screen>
  );
}
