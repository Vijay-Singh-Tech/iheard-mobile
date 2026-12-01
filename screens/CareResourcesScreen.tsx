import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';

import TodayIcon from '../components/TodayIcon';
import type { TodayIconName } from '../components/TodayIcon';
import type { CareRecipient } from '../App';
import { supabase } from '../services/supabase';
import FindSupportDemo from './FindSupportDemo';

type CareResourcesScreenProps = {
  caregiverId: string;
  recipient: CareRecipient;
  onStartAssessment: () => void;
};

export default function CareResourcesScreen({
  caregiverId,
  recipient,
  onStartAssessment,
}: CareResourcesScreenProps) {
  const [page, setPage] = useState<string>();
  const scroll = useRef<ScrollView>(null);
  function openPage(next?: string) {
    setPage(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <ScrollView ref={scroll} keyboardShouldPersistTaps={page === 'Find Support' ? 'handled' : undefined}
      automaticallyAdjustKeyboardInsets={page === 'Find Support'} style={styles.screen} contentContainerStyle={styles.scrollContent}>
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
        {page ? <>
          <Action label="‹ Care Resources" onPress={() => openPage()} />
          <Text accessibilityRole="header" style={styles.heading}>{page}</Text>
          {page === 'Learn' && <Learn caregiverId={caregiverId} recipient={recipient} />}
          {page === 'Assess' && <Assess caregiverId={caregiverId} recipient={recipient} onStart={onStartAssessment} />}
          {page === 'Care Journal' && <Journal caregiverId={caregiverId} />}
          {page === 'Find Support' && <>
            <FindSupportDemo onPreviewChange={() => scroll.current?.scrollTo({ y: 0, animated: false })} />
            <Text style={styles.cardTitle}>Official directories for real services</Text>
            <ExternalLink label="Medicare Care Compare · doctors and clinicians" url="https://www.medicare.gov/care-compare/" />
            <ExternalLink label="ACL Eldercare Locator · local caregiver and respite services" url="https://eldercare.acl.gov/home" />
            <Text style={styles.availability}>Live in-app provider search · Coming Soon</Text>
          </>}
          {page === 'When to Get Help' && <>
            <View style={[styles.panel, styles.safetyCard]}>
              <Text style={styles.cardTitle}>Emergency help in the US</Text>
              <Text style={styles.subtitle}>Call 911 if someone may be in immediate danger or has a life-threatening illness or injury. Examples include severe trouble breathing, severe chest pain, or sudden weakness on one side of the body.</Text>
            </View>
            <View style={styles.panel}>
              <Text style={styles.cardTitle}>Contact a healthcare professional</Text>
              <Text style={styles.subtitle}>For new or worsening concerns that do not appear life-threatening, contact the person's healthcare professional or a nurse advice line for guidance.</Text>
            </View>
            <ExternalLink label="Read emergency guidance from MedlinePlus" url="https://medlineplus.gov/ency/patientinstructions/000593.htm" />
          </>}
        </> : <>
          <View style={styles.intro}>
            <Text accessibilityRole="header" style={styles.heading}>Care Resources</Text>
            <Text style={styles.subtitle}>Practical tools and information to support you and {recipient.preferred_name}.</Text>
          </View>
          <ResourceCard icon="book" title="Learn" description="Care topics, practical tips, and short guides" onPress={() => openPage('Learn')} />
          <ResourceCard icon="assessment" title="Assess" description="Take a wellbeing check and review past results" onPress={() => openPage('Assess')} />
          <ResourceCard icon="support" title="Find Support" description="Simulated search and official directories" onPress={() => openPage('Find Support')} />
          <ResourceCard icon="note" title="Care Journal" description="Read saved observations and voice transcripts" onPress={() => openPage('Care Journal')} />
          <ResourceCard icon="shield" title="When to Get Help" description="When to contact a professional or seek emergency help" safety onPress={() => openPage('When to Get Help')} />
        </>}
      </View>
    </ScrollView>
  );
}

function Action({ label, onPress, selected }: { label: string; onPress: () => void; selected?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.action, (selected || pressed) && styles.pressed]}>
    <Text style={styles.actionText}>{label}</Text>
  </Pressable>;
}

function ExternalLink({ label, url }: { label: string; url: string }) {
  const [failed, setFailed] = useState(false);
  return <>
    <Pressable accessibilityRole="link" style={styles.action} onPress={() => {
      setFailed(false);
      void Linking.openURL(url).catch(() => setFailed(true));
    }}><Text style={styles.actionText}>{label} ↗</Text></Pressable>
    {failed && <Text accessibilityRole="alert" style={styles.description}>Unable to open this website. Try again.</Text>}
  </>;
}

type RecipientProps = { caregiverId: string; recipient: CareRecipient };

const guides = [
  { title: 'Alzheimer’s caregiving', matches: /alzheimer/i,
    description: 'Keep daily routines familiar and adapt activities to what the person enjoys and can comfortably do.',
    source: 'National Institute on Aging', url: 'https://www.nia.nih.gov/health/alzheimers-caregiving' },
  { title: 'Dementia caregiving', matches: /dementia/i,
    description: 'Speak calmly, use simple language, and give the person time to respond. Keep a regular routine when possible.',
    source: 'Alzheimers.gov', url: 'https://www.alzheimers.gov/life-with-dementia/tips-caregivers' },
  { title: 'Parkinson’s disease', matches: /parkinson/i,
    description: 'Keep notes on changes in movement, sleep, or daily activities so you can bring concrete examples to appointments.',
    source: 'National Institute of Neurological Disorders and Stroke', url: 'https://www.ninds.nih.gov/health-information/disorders/parkinsons-disease' },
  { title: 'Daily caregiving and support', matches: null,
    description: 'Write down practical tasks others can help with and make room for regular breaks.',
    source: 'Administration for Community Living', url: 'https://eldercare.acl.gov/home' },
];

function Learn({ caregiverId, recipient }: RecipientProps) {
  const [otherConditions, setOtherConditions] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data } = await supabase.from('care_recipients').select('other_conditions')
          .eq('caregiver_id', caregiverId).eq('id', recipient.id).maybeSingle();
        if (active) setOtherConditions(data?.other_conditions ?? []);
      } catch {
        // The primary condition and complete guide library are still available.
      }
    })();
    return () => { active = false; };
  }, [caregiverId, recipient.id]);
  const conditions = [recipient.primary_condition, ...otherConditions];
  const ranked = guides.map((guide) => ({
    ...guide, relevant: conditions.some((condition) => guide.matches?.test(condition)),
  })).sort((a, b) => Number(b.relevant) - Number(a.relevant));

  return <>
    <Text style={styles.subtitle}>Topics for {recipient.preferred_name} use caregiver-reported conditions. Browse all guides below.</Text>
    {ranked.map((guide) => <View key={guide.title} style={styles.panel}>
      <Text style={styles.cardTitle}>{guide.title}</Text>
      {guide.relevant && <Text style={styles.availability}>Related to a caregiver-reported condition</Text>}
      <Text style={styles.subtitle}>{guide.description}</Text>
      <ExternalLink label={guide.source} url={guide.url} />
    </View>)}
  </>;
}

type Result = { id: string; completed_at: string; assessment_version: string; total_score: number; mvp_category: string };
type JournalEntry = { id: string; created_at: string; care_recipient_id: string | null; transcript: string };
type RecipientLabel = { id: string; preferred_name: string };
const dateTime = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function LoadStatus({ loading, failed, onRetry }: { loading: boolean; failed: boolean; onRetry: () => void }) {
  if (loading) return <ActivityIndicator accessibilityLabel="Loading" color="#512e96" />;
  if (!failed) return null;
  return <>
    <Text accessibilityRole="alert" style={styles.subtitle}>Unable to load this information.</Text>
    <Action label="Try again" onPress={onRetry} />
  </>;
}

function Assess({ caregiverId, recipient, onStart }: RecipientProps & { onStart: () => void }) {
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase.from('wellbeing_checkins')
          .select('id, completed_at, assessment_version, total_score, mvp_category')
          .eq('caregiver_id', caregiverId).eq('care_recipient_id', recipient.id)
          .order('completed_at', { ascending: false }).order('id', { ascending: false }).limit(10);
        if (error) throw error;
        if (active) setResults(data);
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attempt, caregiverId, recipient.id]);
  const latest = results[0];
  const previous = latest && results.slice(1).find((row) => row.assessment_version === latest.assessment_version);
  const difference = latest && previous ? latest.total_score - previous.total_score : undefined;
  return <>
    <Text style={styles.subtitle}>Caregiver wellbeing check-ins for {recipient.preferred_name}.</Text>
    <Action label="Start wellbeing check" onPress={onStart} />
    <Text accessibilityRole="header" style={styles.cardTitle}>Recent results</Text>
    <LoadStatus loading={loading} failed={failed} onRetry={() => { setLoading(true); setFailed(false); setAttempt((n) => n + 1); }} />
    {!loading && !failed && <>
      {results.length === 0 && <Text style={styles.subtitle}>No saved wellbeing results for this recipient yet.</Text>}
      {difference !== undefined && previous && <Text style={styles.subtitle}>
        {difference === 0 ? 'Latest score is unchanged' : 'Latest score is ' + Math.abs(difference) + (difference > 0 ? ' higher' : ' lower')}
        {' compared with ' + dateTime(previous.completed_at) + ' (same assessment version).'}
      </Text>}
      {results.map((row) => <View key={row.id} style={styles.panel}>
        <Text style={styles.cardTitle}>{row.mvp_category}</Text>
        <Text style={styles.subtitle}>Score {row.total_score} · {dateTime(row.completed_at)}</Text>
      </View>)}
    </>}
  </>;
}

const journalPageSize = 20;

function Journal({ caregiverId }: { caregiverId: string }) {
  const [filter, setFilter] = useState('all');
  const [recipients, setRecipients] = useState<RecipientLabel[]>([]);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [limit, setLimit] = useState(journalPageSize);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        let request = supabase.from('journal_entries').select('id, created_at, care_recipient_id, transcript')
          .eq('caregiver_id', caregiverId);
        if (filter === 'unassigned') request = request.is('care_recipient_id', null);
        else if (filter !== 'all') request = request.eq('care_recipient_id', filter);
        const [journal, recipientList] = await Promise.all([
          request.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit + 1),
          supabase.from('care_recipients').select('id, preferred_name').eq('caregiver_id', caregiverId)
            .order('preferred_name').order('id'),
        ]);
        if (journal.error || recipientList.error) throw new Error('Journal unavailable');
        if (active) {
          setEntries(journal.data);
          setRecipients(recipientList.data);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attempt, caregiverId, filter, limit]);
  const filters = [{ id: 'all', preferred_name: 'All recipients' }, ...recipients, { id: 'unassigned', preferred_name: 'Unassigned' }];

  return <>
    <Text style={styles.subtitle}>Saved voice transcripts and the observations recorded in them.</Text>
    <View style={styles.filters}>
      {filters.map(({ id, preferred_name }) => <Action key={id} label={preferred_name} selected={filter === id} onPress={() => {
        if (filter === id) return;
        setLoading(true);
        setFailed(false);
        setLimit(journalPageSize);
        setFilter(id);
      }} />)}
    </View>
    <LoadStatus loading={loading} failed={failed} onRetry={() => { setLoading(true); setFailed(false); setAttempt((n) => n + 1); }} />
    {!loading && !failed && <>
      {entries.length === 0 && <Text style={styles.subtitle}>No saved journal entries for this selection.</Text>}
      {entries.slice(0, limit).map((entry) => <View key={entry.id} style={styles.panel}>
        <Text style={styles.cardTitle}>{recipients.find(({ id }) => id === entry.care_recipient_id)?.preferred_name ?? 'Unassigned'}</Text>
        <Text style={styles.description}>{dateTime(entry.created_at)}</Text>
        <Text style={styles.subtitle} selectable>{entry.transcript}</Text>
      </View>)}
      {entries.length > limit && <Action label="Load older entries" onPress={() => {
        setLoading(true);
        setLimit((n) => n + journalPageSize);
      }} />}
    </>}
  </>;
}

type ResourceCardProps = {
  icon: TodayIconName;
  title: string;
  description: string;
  status?: string;
  safety?: boolean;
  onPress?: () => void;
};

function ResourceCard({
  icon,
  title,
  description,
  status,
  safety,
  onPress,
}: ResourceCardProps) {
  const availability = status ?? (onPress ? undefined : 'Coming soon');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      accessibilityLabel={[title, description, availability].filter(Boolean).join('. ')}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        safety && styles.safetyCard,
        pressed && styles.pressed,
      ]}
    >
      <TodayIcon name={icon} color={safety ? '#c64364' : '#653bad'} size={37} />
      <View style={styles.cardCopy}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        {availability && <Text style={styles.availability}>{availability}</Text>}
      </View>
      <View style={styles.arrow}>
        <TodayIcon name="chevron" color={onPress ? '#512e96' : '#887a9b'} size={18} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8f6fd' },
  scrollContent: { alignItems: 'center', paddingBottom: 16 },
  brandBar: {
    width: '100%',
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#eee7fa',
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 48,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  wordmark: { color: '#272047', fontSize: 21, fontWeight: '800', letterSpacing: -0.3 },
  notification: { position: 'absolute', right: 17, opacity: 0.7 },
  content: { width: '100%', maxWidth: 540, paddingHorizontal: 14, gap: 11 },
  intro: { paddingHorizontal: 6, paddingTop: 9, paddingBottom: 3, gap: 4 },
  heading: { color: '#241d40', fontSize: 25, fontWeight: '800', letterSpacing: -0.55 },
  subtitle: { color: '#494155', fontSize: 15, lineHeight: 20 },
  card: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#e5ddf2',
    backgroundColor: '#f3effb',
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  safetyCard: { backgroundColor: '#fceff2', borderColor: '#f3d8e1' },
  pressed: { backgroundColor: '#e9dff8' },
  cardCopy: { flex: 1, gap: 2 },
  cardTitle: { color: '#241d40', fontSize: 18, fontWeight: '800', letterSpacing: -0.25 },
  description: { color: '#41354f', fontSize: 13, lineHeight: 17 },
  availability: { color: '#655274', fontSize: 11, lineHeight: 14, fontWeight: '600' },
  panel: { gap: 6, padding: 12, borderRadius: 15, borderWidth: 1, borderColor: '#e5ddf2', backgroundColor: '#f3effb' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  action: { minHeight: 44, justifyContent: 'center', borderRadius: 11, borderWidth: 1, borderColor: '#dfd2f1',
    backgroundColor: '#f7f1fd', paddingHorizontal: 11, paddingVertical: 8 },
  actionText: { color: '#512e96', fontSize: 14, fontWeight: '700' },
  arrow: { transform: [{ rotate: '-90deg' }] },
});
