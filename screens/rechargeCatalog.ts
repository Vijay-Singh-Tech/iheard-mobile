type Media = { id: string; title: string; description: string };
export type Video = Media & { source: number; thumbnail: number };
export type Track = Media & { sources: Record<5 | 10 | 15, number> };
export type Guide = Media & { minutes: number; steps: string[] };

export const videos: Video[] = [
  { id: 'kitten-bounce', title: 'Kitten Bounce', description: 'A curious kitten tries to catch a bouncing ball. Silent animation · 32 sec.',
    source: require('../assets/recharge/media/kitten.mp4'), thumbnail: require('../assets/recharge/media/kitten.png') },
  { id: 'duck-wiggle', title: 'Duck Wiggle', description: 'A little duck paddles and wiggles across the pond. Silent animation · 32 sec.',
    source: require('../assets/recharge/media/duck.mp4'), thumbnail: require('../assets/recharge/media/duck.png') },
];

export const tracks: Track[] = [
  { id: 'soft-keys', title: 'Soft Keys', description: 'An original, gentle instrumental melody.',
    sources: { 5: require('../assets/recharge/media/piano-5.m4a'), 10: require('../assets/recharge/media/piano-10.m4a'), 15: require('../assets/recharge/media/piano-15.m4a') } },
  { id: 'soft-rain', title: 'Soft Rain', description: 'A quiet, synthesized rain soundscape.',
    sources: { 5: require('../assets/recharge/media/rain-5.m4a'), 10: require('../assets/recharge/media/rain-10.m4a'), 15: require('../assets/recharge/media/rain-15.m4a') } },
  { id: 'ocean-waves', title: 'Ocean Waves', description: 'A slow, synthesized tide.',
    sources: { 5: require('../assets/recharge/media/ocean-5.m4a'), 10: require('../assets/recharge/media/ocean-10.m4a'), 15: require('../assets/recharge/media/ocean-15.m4a') } },
  { id: 'forest-air', title: 'Forest Air', description: 'A synthesized breeze with soft birdlike notes.',
    sources: { 5: require('../assets/recharge/media/forest-5.m4a'), 10: require('../assets/recharge/media/forest-10.m4a'), 15: require('../assets/recharge/media/forest-15.m4a') } },
];

export const guides: Guide[] = [
  { id: 'quiet-reset', title: 'Quiet Reset', description: 'A short grounding exercise.', minutes: 2,
    steps: ['Find a comfortable seat or stand with both feet on the floor. Let your hands rest.',
      'Spend about a minute noticing what you can see, hear, and feel around you. Let your breathing stay natural.',
      'Take another quiet moment. When you are ready, notice one small thing you would like to do next.'] },
  { id: 'gentle-stretch', title: 'Gentle Stretch', description: 'Unwind with a few easy movements.', minutes: 3,
    steps: ['Sit in a stable chair or stand comfortably. Let your shoulders drop.',
      'Slowly roll your shoulders a few times. Keep the movement small and skip anything uncomfortable.',
      'Rest your arms in your lap or at your sides. Take a quiet moment before returning to your day.'] },
  { id: 'gratitude', title: 'A Moment of Gratitude', description: 'Make space for one small good thing.', minutes: 4,
    steps: ['Think of one small thing you appreciated today. It might be a warm drink or a kind word.',
      'Pause and notice one detail about it. You can write it down or keep it in mind.',
      'If nothing comes to mind, that is okay. Use the rest of this break however feels comfortable.'] },
  { id: 'mindful-pause', title: 'Mindful Pause', description: 'Spend a few minutes noticing the present.', minutes: 5,
    steps: ['Choose a comfortable position. Let your eyes rest on one spot or close them if you prefer.',
      'Notice ordinary sounds and sensations for a few minutes. When your mind wanders, gently come back to one sound or sensation.',
      'When you are ready, look around and take your time returning to what you were doing.'] },
];

export const breathingId = 'breathing-break';
export type Mood = 'okay' | 'stressed' | 'difficult';
export type Wellbeing = { completed_at: string; total_score: number; health_matrix_values: unknown };
export type Suggestion = { activityId: string; reason: string };
const week = 7 * 24 * 60 * 60 * 1000;

export function suggestRecharge(mood?: Mood, wellbeing?: Wellbeing): Suggestion {
  if (mood === 'okay') return { activityId: videos[0].id, reason: 'A light moment for the mood you chose.' };
  if (mood === 'stressed') return { activityId: breathingId, reason: 'A short, steady pause for the mood you chose.' };
  if (mood === 'difficult') return { activityId: guides[0].id, reason: 'A quiet break for the mood you chose.' };
  const age = wellbeing ? Date.now() - Date.parse(wellbeing.completed_at) : Infinity;
  if (wellbeing && age >= 0 && age <= week) {
    const dimensions = wellbeing.health_matrix_values as { sleep?: number; fatigue?: number } | null;
    if ((dimensions?.sleep ?? 0) >= 2 || (dimensions?.fatigue ?? 0) >= 2) {
      return { activityId: guides[0].id, reason: 'A low-effort pause based on your recent check-in.' };
    }
    if (wellbeing.total_score >= 7) return { activityId: breathingId, reason: 'A short guided pause based on your recent check-in.' };
    return { activityId: guides[2].id, reason: 'A small reflective break based on your recent check-in.' };
  }
  return { activityId: guides[0].id, reason: 'An easy two-minute break to try anytime.' };
}

export function activityTitle(id: string) {
  return id === breathingId ? 'Breathing Break' :
    [...videos, ...tracks, ...guides].find((activity) => activity.id === id)?.title;
}
