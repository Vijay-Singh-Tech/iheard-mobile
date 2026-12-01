import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';

import TodayIcon from '../components/TodayIcon';
import { supabase } from '../services/supabase';
import { BreathingSession, GuidedSession, RechargeAudio, RechargeButton, RechargeVideo } from './RechargeActivities';
import { activityTitle, breathingId, guides, suggestRecharge, tracks, videos } from './rechargeCatalog';
import type { Mood, Wellbeing } from './rechargeCatalog';

const activities = [
  {
    id: 'videos',
    title: 'Smile & Laugh',
    description: 'Funny and uplifting clips to brighten your day',
    icon: 'okay',
    thumbnail: require('../assets/recharge/smile.png'),
  },
  {
    id: 'breathing',
    title: 'Breathing Break',
    description: 'Guided 1–3 minute breathing exercises',
    icon: 'wind',
    thumbnail: require('../assets/recharge/breathing.png'),
  },
  {
    id: 'music',
    title: 'Relaxing Music',
    description: 'Calming music and soothing sounds',
    icon: 'music',
    thumbnail: require('../assets/recharge/music.png'),
  },
  {
    id: 'guides',
    title: 'Take a Break',
    description: 'Simple 2–5 minute relaxation activities',
    icon: 'cup',
    thumbnail: require('../assets/recharge/break.png'),
  },
  {
    id: 'personal',
    title: 'Just for You',
    description: 'Personalized suggestions based on how you’re feeling',
    icon: 'heart',
    thumbnail: require('../assets/recharge/personal.png'),
  },
] as const;

type Category = (typeof activities)[number]['id'];
type Page =
  | { kind: 'home' | 'favorites' | Category }
  | { kind: 'activity'; id: string; quick?: boolean }
  | { kind: 'feedback'; id: string; sessionId: string };

const responses = [
  ['better', 'A little better'], ['same', 'About the same'], ['unsure', 'Not sure'],
] as const;
type Response = (typeof responses)[number][0];

const moods = [
  ['okay', 'Doing okay'], ['stressed', 'A little stressed'], ['difficult', 'Having a difficult day'],
] as const;

function createSessionId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const nibble = Math.floor(Math.random() * 16);
    return (char === 'x' ? nibble : (nibble & 3) | 8).toString(16);
  });
}

export default function RechargeScreen({ caregiverId }: { caregiverId: string }) {
  const scroll = useRef<ScrollView>(null);
  const [page, setPage] = useState<Page>({ kind: 'home' });
  const [activityBack, setActivityBack] = useState<Page>({ kind: 'home' });
  const [homeMessage, setHomeMessage] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [favoriteError, setFavoriteError] = useState('');
  const [reload, setReload] = useState(0);
  const [mood, setMood] = useState<Mood>();
  const [wellbeing, setWellbeing] = useState<Wellbeing>();
  const [duration, setDuration] = useState<1 | 2 | 3>(2);
  const [response, setResponse] = useState<Response>();
  const [feedbackError, setFeedbackError] = useState('');
  const sessionId = useRef('');
  const suggestion = suggestRecharge(mood, wellbeing);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const { data, error } = await supabase.from('recharge_favorites')
          .select('activity_id').eq('caregiver_id', caregiverId).order('created_at', { ascending: false });
        if (error) throw error;
        if (current) setFavorites(data.map((row) => row.activity_id));
      } catch {
        if (current) setFavoriteError('Unable to load favorites.');
      } finally {
        if (current) setLoading(false);
      }
    })();
    return () => { current = false; };
  }, [caregiverId, reload]);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const { data, error } = await supabase.from('wellbeing_checkins')
          .select('completed_at, total_score, health_matrix_values')
          .eq('caregiver_id', caregiverId).order('completed_at', { ascending: false }).limit(1).maybeSingle();
        if (current && !error && data) setWellbeing(data);
      } catch {
        // Personalization falls back to the default activity.
      }
    })();
    return () => { current = false; };
  }, [caregiverId]);

  function show(next: Page) {
    setPage(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function openActivity(id: string, quick = false, back = page) {
    setActivityBack(back);
    setDuration(2);
    sessionId.current = createSessionId();
    show({ kind: 'activity', id, quick });
  }

  function finished(id: string) {
    setResponse(undefined);
    setFeedbackError('');
    show({ kind: 'feedback', id, sessionId: sessionId.current });
  }

  async function toggleFavorite(id: string) {
    if (busy || loading) return;
    const exists = favorites.includes(id);
    setBusy(true);
    setFavoriteError('');
    try {
      const result = exists
        ? await supabase.from('recharge_favorites').delete().eq('caregiver_id', caregiverId).eq('activity_id', id)
        : await supabase.from('recharge_favorites').upsert(
          { caregiver_id: caregiverId, activity_id: id },
          { onConflict: 'caregiver_id,activity_id', ignoreDuplicates: true },
        );
      if (result.error) throw result.error;
      setFavorites((items) => exists ? items.filter((item) => item !== id) : [id, ...items]);
    } catch {
      setFavoriteError('Unable to update this favorite. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function saveFeedback() {
    if (page.kind !== 'feedback' || !response || busy) return;
    setBusy(true);
    setFeedbackError('');
    try {
      const { error } = await supabase.from('recharge_feedback').upsert({
        caregiver_id: caregiverId, activity_id: page.id, session_id: page.sessionId, response,
      }, { onConflict: 'caregiver_id,session_id', ignoreDuplicates: true });
      if (error) throw error;
      setHomeMessage('Thanks. Your feedback was saved.');
      show({ kind: 'home' });
    } catch {
      setFeedbackError('Unable to save feedback. Your selection is still here. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const favoriteAction = (id: string) => (
    <RechargeButton label={favorites.includes(id) ? 'Remove favorite' : 'Save favorite'}
      disabled={busy || loading} onPress={() => void toggleFavorite(id)} />
  );

  function listItem(id: string, description: string, thumbnail?: number) {
    return (
      <Pressable key={id} accessibilityRole="button" onPress={() => openActivity(id)}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
        <View style={styles.cardText}>
          <Text style={styles.title}>{activityTitle(id)}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        {thumbnail && <Image accessible={false} source={thumbnail} style={styles.thumbnail} />}
        <View style={styles.arrow}><TodayIcon name="chevron" size={17} /></View>
      </Pressable>
    );
  }

  function details() {
    if (page.kind === 'feedback') {
      return <>
        <Text accessibilityRole="header" style={styles.heading}>How Do You Feel Now?</Text>
        <Text style={styles.subtitle}>After {activityTitle(page.id)}, choose the answer that feels closest.</Text>
        {responses.map(([id, label]) => <RechargeButton key={id} label={label} selected={response === id} disabled={busy}
          onPress={() => { setResponse(id); setFeedbackError(''); }} />)}
        {feedbackError ? <Text accessibilityRole="alert" style={styles.description}>{feedbackError}</Text> : null}
        <RechargeButton primary label={busy ? 'Saving…' : 'Save feedback'} disabled={!response || busy} onPress={() => void saveFeedback()} />
        <RechargeButton label="Skip" disabled={busy} onPress={() => show({ kind: 'home' })} />
      </>;
    }

    if (page.kind === 'activity') {
      const { id, quick } = page;
      const video = videos.find((item) => item.id === id);
      const track = tracks.find((item) => item.id === id);
      const guide = guides.find((item) => item.id === id);
      return <>
        <Text accessibilityRole="header" style={styles.heading}>{activityTitle(id)}</Text>
        <View style={styles.panel}>
          {id === breathingId && <>
            {!quick && <View style={styles.actions}>
              {([1, 2, 3] as const).map((value) => <RechargeButton key={value} label={value + ' min'}
                selected={duration === value} onPress={() => setDuration(value)} />)}
            </View>}
            <BreathingSession key={duration} seconds={duration * 60} autoStart={!!quick} onFinish={() => finished(id)} />
          </>}
          {video && <RechargeVideo key={id} video={video} onFinish={() => finished(id)} onNext={() => {
            const next = videos[(videos.indexOf(video) + 1) % videos.length];
            openActivity(next.id, false, activityBack);
          }} />}
          {track && <RechargeAudio key={id} track={track} onFinish={() => finished(id)} />}
          {guide && <GuidedSession key={id} guide={guide} autoStart={!!quick} onFinish={() => finished(id)} />}
        </View>
        {favoriteAction(id)}
      </>;
    }

    return <>
      <Text accessibilityRole="header" style={styles.heading}>
        {page.kind === 'favorites' ? 'Favorites' : activities.find(({ id }) => id === page.kind)?.title}
      </Text>
      {page.kind === 'videos' && videos.map((item) => listItem(item.id, item.description, item.thumbnail))}
      {page.kind === 'music' && tracks.map((item) => listItem(item.id, item.description))}
      {page.kind === 'guides' && guides.map((item) => listItem(item.id, item.minutes + ' min · ' + item.description))}
      {page.kind === 'personal' && <>
        <Text style={styles.subtitle}>How are you feeling right now? This optional choice is used for this visit.</Text>
        <View style={styles.actions}>
          {moods.map(([id, label]) => <RechargeButton key={id} label={label} selected={mood === id}
            onPress={() => setMood(mood === id ? undefined : id)} />)}
        </View>
        <View style={styles.panel}>
          <Text style={styles.title}>Suggested for you</Text>
          <Text style={styles.description}>{suggestion.reason}</Text>
          <RechargeButton primary label={activityTitle(suggestion.activityId) ?? 'Open suggestion'}
            onPress={() => openActivity(suggestion.activityId)} />
        </View>
        <Text style={styles.title}>Try something else</Text>
        {[breathingId, guides[0].id, tracks[1].id, videos[0].id].filter((id) => id !== suggestion.activityId)
          .map((id) => listItem(id, 'Open activity'))}
      </>}
      {page.kind === 'favorites' && (loading
        ? <Text style={styles.description}>Loading favorites…</Text>
        : favorites.filter(activityTitle).length
          ? favorites.filter(activityTitle).map((id) => (
            <View key={id} style={styles.panel}>
              <RechargeButton label={activityTitle(id)!} onPress={() => openActivity(id)} />
              {favoriteAction(id)}
            </View>
          ))
          : !favoriteError && <Text style={styles.subtitle}>Saved activities will appear here.</Text>)}
    </>;
  }

  return (
    <ScrollView ref={scroll} style={styles.screen} contentContainerStyle={styles.scrollContent}>
      <View style={styles.brandBar}>
        <View accessible accessibilityLabel="iHEARD" style={styles.brand}>
          <TodayIcon name="brand" size={29} />
          <Text maxFontSizeMultiplier={1.3} style={styles.wordmark}>iHEARD</Text>
        </View>
        <View
          accessible
          accessibilityLabel="Notifications unavailable"
          accessibilityState={{ disabled: true }}
          style={styles.notification}
        >
          <TodayIcon name="bell" color="#776a89" size={23} />
        </View>
      </View>

      <View style={styles.content}>
        {page.kind !== 'home' ? <>
          {page.kind !== 'feedback' && <RechargeButton label="‹ Back" disabled={busy} onPress={() =>
            show(page.kind === 'activity' ? activityBack : { kind: 'home' })} />}
          {details()}
        </> : <>
          <View style={styles.intro}>
            <View style={styles.headingRow}>
              <TodayIcon name="lotus" size={37} />
              <Text accessibilityRole="header" style={styles.heading}>Recharge</Text>
            </View>
            <Text style={styles.subtitle}>
              Take a short break, relax, and do something that helps you feel better.
            </Text>
          </View>

          {homeMessage ? <Text accessibilityRole="alert" style={styles.subtitle}>{homeMessage}</Text> : null}
          <View style={styles.actions}>
            <RechargeButton primary label="Quick Recharge · 2 min" onPress={() => {
              setHomeMessage('');
              openActivity(suggestion.activityId === breathingId ? breathingId : guides[0].id, true);
            }} />
            <RechargeButton label="Favorites" onPress={() => show({ kind: 'favorites' })} />
          </View>
          {activities.map(({ id, title, description, icon, thumbnail }) => (
            <Pressable
              key={title}
              accessibilityRole="button"
              accessibilityLabel={`${title}. ${description}.`}
              onPress={() => {
                if (id === 'breathing') openActivity(breathingId);
                else show({ kind: id });
              }}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            >
              <TodayIcon name={icon} size={34} />
              <View style={styles.cardText}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.description}>{description}</Text>
              </View>
              <Image accessible={false} source={thumbnail} style={styles.thumbnail} />
              <View style={styles.arrow}>
                <TodayIcon name="chevron" size={17} />
              </View>
            </Pressable>
          ))}
        </>}
        {favoriteError ? <>
          <Text accessibilityRole="alert" style={styles.description}>{favoriteError}</Text>
          <RechargeButton label="Reload favorites" disabled={loading || busy} onPress={() => {
            setFavoriteError('');
            setLoading(true);
            setReload((n) => n + 1);
          }} />
        </> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8f6fd' },
  scrollContent: { alignItems: 'center', paddingBottom: 18 },
  brandBar: {
    width: '100%',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eee7fa',
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 48,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  wordmark: { color: '#272047', fontSize: 21, fontWeight: '800', letterSpacing: -0.3 },
  notification: { position: 'absolute', right: 17, opacity: 0.7 },
  content: { width: '100%', maxWidth: 540, paddingHorizontal: 12, gap: 9 },
  intro: { paddingHorizontal: 8, paddingVertical: 10, gap: 4 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  heading: { flexShrink: 1, color: '#241d40', fontSize: 31, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { color: '#3e354e', fontSize: 16, lineHeight: 21 },
  card: {
    minHeight: 83,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: '#faf7ff',
    borderWidth: 1,
    borderColor: '#e7dff4',
    borderRadius: 18,
  },
  cardPressed: { backgroundColor: '#eee5f8' },
  cardText: { flex: 1, gap: 2 },
  title: { color: '#241d40', fontSize: 17, fontWeight: '800', letterSpacing: -0.25 },
  description: { color: '#3e354e', fontSize: 13, lineHeight: 16 },
  panel: { gap: 12, padding: 14, borderRadius: 16, backgroundColor: '#faf7ff', borderWidth: 1, borderColor: '#e7ddf4' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumbnail: { width: '26%', maxWidth: 100, height: 59, borderRadius: 11 },
  arrow: { transform: [{ rotate: '-90deg' }] },
});
