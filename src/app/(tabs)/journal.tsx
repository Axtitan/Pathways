import { useLocalSearchParams, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { LayoutAnimation, Pressable, View } from 'react-native';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Button, Card, Chip, Screen, SectionHeader, T, tap } from '../../components/ui';
import { promptForDay } from '../../data/content';
import { relativeDay } from '../../data/dates';
import { useStore } from '../../data/store';
import { useSingleFlight } from '../../lib/useSingleFlight';
import { moodMeta, type Mood } from '../../data/types';
import { useTheme } from '../../theme/ThemeProvider';
import { alpha } from '../../theme/tokens';

const tagOptions = ['confidence', 'school', 'friends', 'family', 'goals', 'career', 'gratitude'];
const tagColors = ['coral', 'sky', 'pink', 'teal', 'lavender', 'sunshine', 'green'] as const;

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

  useEffect(() => {
    if (params.prompt) setCustomPrompt(params.prompt);
  }, [params.prompt]);

  const prompt = customPrompt ?? promptForDay(offset);
  const entries = state.journal.entries;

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
          Reflect &amp; Grow
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="lock" size={14} color={colors.muted} />
          <T v="label" c="muted">
            Your calm space. Only you can see this.
          </T>
        </View>
      </View>

      <Card tint={cat.lavender} tintOpacity={0.1} borderColor={alpha(cat.lavender, 0.4)} style={{ padding: 20, borderRadius: 24 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Chip label={customPrompt ? 'Pathway reflection' : "Today's prompt"} color={cat.lavender} icon="sparkle" />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show another prompt"
            hitSlop={8}
            onPress={() => {
              tap();
              setCustomPrompt(undefined);
              setOffset((o) => o + 1);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            <Icon name="refresh" size={14} color={cat.lavender} />
            <T v="caption" color={cat.lavender}>
              New prompt
            </T>
          </Pressable>
        </View>
        <T v="quote">{prompt}</T>
      </Card>

      <View style={{ gap: 10 }}>
        <T v="label" c="muted">
          How are you feeling?
        </T>
        <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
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
                style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 18, backgroundColor: sel ? alpha(c, 0.18) : colors.surface, borderWidth: sel ? 2 : 1, borderColor: sel ? c : colors.border, transform: [{ scale: sel ? 1.04 : 1 }] }}
              >
                <T style={{ fontSize: 24, lineHeight: 30 }}>{meta.emoji}</T>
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
                style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: sel ? alpha(c, 0.18) : 'transparent', borderWidth: 1, borderColor: sel ? c : colors.border, borderStyle: sel ? 'solid' : 'dashed' }}
              >
                <T v="caption" color={sel ? c : colors.muted}>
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
        entries.slice(0, 20).map((e) => {
          const meta = e.mood ? moodMeta[e.mood] : null;
          const expanded = open === e.id;
          return (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setOpen(expanded ? null : e.id);
              }}
            >
              <Card style={{ flexDirection: 'row', gap: 14, alignItems: expanded ? 'flex-start' : 'center', padding: 14, borderRadius: 20 }}>
                <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: alpha(meta ? cat[meta.color] : colors.primary, 0.16), alignItems: 'center', justifyContent: 'center' }}>
                  <T style={{ fontSize: 22, lineHeight: 28 }}>{meta?.emoji ?? '📝'}</T>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="bodyStrong">{e.title}</T>
                  <T v="caption" c="muted" numberOfLines={expanded ? undefined : 1}>
                    {relativeDay(e.createdAt)} · {expanded ? '' : e.text}
                  </T>
                  {expanded ? (
                    <>
                      {e.prompt ? (
                        <T v="caption" color={cat.lavender}>
                          {e.prompt}
                        </T>
                      ) : null}
                      <T c="muted">{e.text}</T>
                      {e.tags.length ? (
                        <T v="caption" c="primary">
                          {e.tags.map((t) => `#${t}`).join('  ')}
                        </T>
                      ) : null}
                      <Pressable onPress={() => deleteEntry(e.id)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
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
        })
      )}
    </Screen>
  );
}
