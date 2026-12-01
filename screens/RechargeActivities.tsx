import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Image, Pressable, StyleSheet, View } from 'react-native';
import { useEvent, useEventListener } from 'expo';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';

import { Text } from '../components/AppText';
import type { Guide, Track, Video } from './rechargeCatalog';

export function RechargeButton({ label, onPress, primary, disabled, selected }: {
  label: string; onPress: () => void; primary?: boolean; disabled?: boolean; selected?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, selected }}
      onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.button, primary && styles.primary, selected && styles.selected, (pressed || disabled) && styles.dim]}>
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

const timeLabel = (seconds: number) => {
  const total = Math.max(0, Math.ceil(seconds));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
};

function useCountdown(seconds: number, autoStart: boolean, onFinish: () => void) {
  const [remaining, setRemaining] = useState(seconds);
  const [state, setState] = useState<'ready' | 'running' | 'paused'>(autoStart ? 'running' : 'ready');
  const remainingMs = useRef(seconds * 1000);
  const startedAt = useRef<number | null>(autoStart ? performance.now() : null);
  const finish = useRef(onFinish);
  finish.current = onFinish;

  useEffect(() => {
    function pause() {
      if (startedAt.current === null) return;
      remainingMs.current = Math.max(0, remainingMs.current - (performance.now() - startedAt.current));
      startedAt.current = null;
      setRemaining(remainingMs.current / 1000);
      setState('paused');
    }
    const subscription = AppState.addEventListener('change', (next) => { if (next !== 'active') pause(); });
    const interval = setInterval(() => {
      if (startedAt.current === null) return;
      const left = remainingMs.current - (performance.now() - startedAt.current);
      if (left <= 0) {
        startedAt.current = null;
        remainingMs.current = 0;
        setRemaining(0);
        finish.current();
      } else {
        setRemaining(left / 1000);
      }
    }, 150);
    return () => { subscription.remove(); clearInterval(interval); };
  }, []);
  return {
    remaining, state,
    start: () => {
      if (startedAt.current !== null) return;
      startedAt.current = performance.now();
      setState('running');
    },
    pause: () => {
      if (startedAt.current === null) return;
      remainingMs.current = Math.max(0, remainingMs.current - (performance.now() - startedAt.current));
      startedAt.current = null;
      setRemaining(remainingMs.current / 1000);
      setState('paused');
    },
    reset: () => {
      startedAt.current = null;
      remainingMs.current = seconds * 1000;
      setRemaining(seconds);
      setState('ready');
    },
  };
}

export function BreathingSession({ seconds, autoStart, onFinish }: {
  seconds: number; autoStart: boolean; onFinish: () => void;
}) {
  const timer = useCountdown(seconds, autoStart, onFinish);
  const [reduceMotion, setReduceMotion] = useState(true);
  const scale = useRef(new Animated.Value(0.8)).current;
  const phase = Math.floor(seconds - timer.remaining) % 8 < 4 ? 'Breathe in' : 'Breathe out';
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (active) setReduceMotion(enabled); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (reduceMotion) { scale.setValue(1); return; }
    if (timer.state === 'paused') return;
    const animation = Animated.timing(scale, {
      toValue: timer.state === 'running' && phase === 'Breathe in' ? 1.16 : 0.8,
      duration: timer.state === 'running' ? 4000 : 160,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [phase, reduceMotion, scale, timer.state]);
  return (
    <View style={styles.stack}>
      <Text style={styles.body}>Follow the circle at a comfortable pace, or breathe naturally.</Text>
      <View style={styles.circleFrame}>
        <Animated.View style={[styles.circle, { transform: [{ scale }] }]} />
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.centerLabel}>
        {timer.state === 'ready' ? 'Ready when you are' : timer.state === 'paused' ? 'Paused' : phase}
      </Text>
      <Text style={styles.centerLabel}>{timeLabel(timer.remaining)}</Text>
      <View style={styles.row}>
        <RechargeButton primary label={timer.state === 'ready' ? 'Start' : timer.state === 'paused' ? 'Resume' : 'Pause'}
          onPress={timer.state === 'running' ? timer.pause : timer.start} />
        <RechargeButton label="Stop" disabled={timer.state === 'ready'} onPress={timer.reset} />
      </View>
    </View>
  );
}

export function GuidedSession({ guide, autoStart, onFinish }: {
  guide: Guide; autoStart: boolean; onFinish: () => void;
}) {
  const [step, setStep] = useState(0);
  const timer = useCountdown(guide.minutes * 60, autoStart, onFinish);
  return (
    <View style={styles.stack}>
      <Text style={styles.body}>{guide.minutes} min · {guide.description}</Text>
      <Text style={styles.centerLabel}>Step {step + 1} of {guide.steps.length}</Text>
      <Text style={styles.body}>{guide.steps[step]}</Text>
      <Text style={styles.centerLabel}>{timeLabel(timer.remaining)}</Text>
      <View style={styles.row}>
        <RechargeButton label={timer.state === 'ready' ? 'Start timer' : timer.state === 'paused' ? 'Resume timer' : 'Pause timer'}
          onPress={timer.state === 'running' ? timer.pause : timer.start} />
        <RechargeButton label="Previous step" disabled={step === 0} onPress={() => setStep(step - 1)} />
        {step < guide.steps.length - 1
          ? <RechargeButton primary label="Next step" onPress={() => setStep(step + 1)} />
          : <RechargeButton primary label="Finish" onPress={onFinish} />}
      </View>
    </View>
  );
}

export function RechargeVideo({ video, onFinish, onNext }: { video: Video; onFinish: () => void; onNext: () => void }) {
  const [attempt, setAttempt] = useState(0);
  return <VideoPlayer key={attempt} video={video} onFinish={onFinish} onNext={onNext} retry={() => setAttempt((n) => n + 1)} />;
}

function VideoPlayer({ video, onFinish, onNext, retry }: { video: Video; onFinish: () => void; onNext: () => void; retry: () => void }) {
  const player = useVideoPlayer(video.source, (instance) => { instance.muted = true; });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [started, setStarted] = useState(false);
  useEventListener(player, 'playToEnd', onFinish);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => { if (next !== 'active') player.pause(); });
    return () => subscription.remove();
  }, [player]);
  return (
    <View style={styles.stack}>
      {started ? <VideoView player={player} nativeControls={false} contentFit="contain" style={styles.video} />
        : <Image accessible={false} source={video.thumbnail} style={styles.video} />}
      <Text style={styles.body}>{video.description}</Text>
      {status === 'error' && <Text accessibilityRole="alert" style={styles.body}>This video could not load.</Text>}
      {status === 'loading' && <Text style={styles.body}>Loading video…</Text>}
      <View style={styles.row}>
        {status === 'error' ? <RechargeButton label="Retry video" onPress={retry} />
          : <RechargeButton primary label={isPlaying ? 'Pause video' : started ? 'Resume video' : 'Play video'}
            disabled={status !== 'readyToPlay'} onPress={() => {
              if (isPlaying) player.pause();
              else { setStarted(true); player.play(); }
            }} />}
        <RechargeButton label="Next Video" onPress={onNext} />
      </View>
      <Text style={styles.credit}>Original animation created for iHEARD. No third-party footage or audio.</Text>
    </View>
  );
}

export function RechargeAudio({ track, onFinish }: { track: Track; onFinish: () => void }) {
  const [minutes, setMinutes] = useState<5 | 10 | 15>(5);
  const [attempt, setAttempt] = useState(0);
  const [engaged, setEngaged] = useState(false);
  return (
    <View style={styles.stack}>
      <Text style={styles.body}>{track.description}</Text>
      <Text style={styles.centerLabel}>Relaxation timer</Text>
      <View style={styles.row}>
        {([5, 10, 15] as const).map((value) => <RechargeButton key={value} label={value + ' min'} selected={minutes === value}
          disabled={engaged} onPress={() => setMinutes(value)} />)}
      </View>
      <AudioPlayer key={minutes + ':' + attempt} source={track.sources[minutes]} seconds={minutes * 60}
        onFinish={onFinish} onEngaged={setEngaged} retry={() => { setEngaged(false); setAttempt((n) => n + 1); }} />
      <Text style={styles.credit}>Original synthesized audio created for iHEARD. No third-party recordings or samples.</Text>
    </View>
  );
}

function AudioPlayer({ source, seconds, onFinish, onEngaged, retry }: {
  source: number; seconds: number; onFinish: () => void; onEngaged: (engaged: boolean) => void; retry: () => void;
}) {
  const player = useAudioPlayer(source);
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  const [starting, setStarting] = useState(false);
  const [started, setStarted] = useState(false);
  const active = useRef(true);
  const configuredPlayback = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (configuredPlayback.current) {
        void setAudioModeAsync({ shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
      }
    };
  }, []);
  const hasError = error || status.playbackState.toLowerCase() === 'failed';
  useEffect(() => {
    if (status.isLoaded || hasError) return;
    const timeout = setTimeout(() => setError(true), 8000);
    return () => clearTimeout(timeout);
  }, [status.isLoaded, hasError]);
  useEffect(() => { if (status.didJustFinish && started) onFinish(); }, [status.didJustFinish, started, onFinish]);
  async function play() {
    if (status.playing) { player.pause(); return; }
    setStarting(true);
    try {
      configuredPlayback.current = true;
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, shouldPlayInBackground: true,
        interruptionMode: 'doNotMix' });
      if (!active.current) return;
      player.play();
      setStarted(true);
      onEngaged(true);
    } catch {
      if (active.current) setError(true);
    } finally {
      if (active.current) setStarting(false);
    }
  }
  async function stop() {
    player.pause();
    try {
      await player.seekTo(0);
      if (!active.current) return;
      setStarted(false);
      onEngaged(false);
    } catch { if (active.current) setError(true); }
  }
  return (
    <>
      <Text style={styles.centerLabel}>{timeLabel(seconds - status.currentTime)} remaining</Text>
      {!status.isLoaded && !hasError && <Text style={styles.body}>Loading audio…</Text>}
      {hasError ? <>
        <Text accessibilityRole="alert" style={styles.body}>This track could not play.</Text>
        <RechargeButton label="Retry audio" onPress={retry} />
      </> : (
        <View style={styles.row}>
          <RechargeButton primary label={status.playing ? 'Pause audio' : started ? 'Resume audio' : 'Play audio'}
            disabled={!status.isLoaded || starting} onPress={() => void play()} />
          <RechargeButton label="Stop audio" disabled={!started || starting} onPress={() => void stop()} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { minHeight: 46, justifyContent: 'center', borderRadius: 12, borderWidth: 1,
    borderColor: '#cab7e5', backgroundColor: '#f7f0ff', paddingVertical: 9, paddingHorizontal: 12 },
  selected: { borderColor: '#7046ac', backgroundColor: '#e8daf8' },
  primary: { backgroundColor: '#562f96', borderColor: '#562f96' },
  dim: { opacity: 0.6 },
  buttonText: { color: '#512e96', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  primaryText: { color: '#fff' },
  body: { color: '#423751', fontSize: 16, lineHeight: 23 },
  centerLabel: { color: '#34234c', fontSize: 17, fontWeight: '700' },
  credit: { color: '#675577', fontSize: 13, lineHeight: 18 },
  video: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: '#ece0fb' },
  circleFrame: { minHeight: 170, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 132, height: 132, borderRadius: 66, borderWidth: 3, borderColor: '#9368ca', backgroundColor: '#dccef4' },
});
