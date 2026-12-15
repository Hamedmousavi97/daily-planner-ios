export const Colors = {
  // Cool night ink. Lime is the one loud color, used for the thing you do next.
  background: '#0B1020',
  backgroundSecondary: '#070B16',
  card: '#151C2E',
  cardBorder: 'rgba(247, 244, 238, 0.10)',
  cardStrong: '#1C2540',
  track: 'rgba(247, 244, 238, 0.08)',

  accent: '#C8F54A',
  accentLight: '#E4FF8A',
  accentDark: '#9BC42A',
  accentGlow: 'rgba(200, 245, 74, 0.16)',

  good: '#3EE0A0',
  goodGlow: 'rgba(62, 224, 160, 0.16)',
  bad: '#FF6B8A',
  badGlow: 'rgba(255, 107, 138, 0.16)',

  gold: '#F5B942',
  goldGlow: 'rgba(245, 185, 66, 0.18)',
  purple: '#C9A0FF',
  purpleDark: '#9B74E0',
  purpleGlow: 'rgba(201, 160, 255, 0.18)',
  teal: '#3DDCB8',
  sky: '#6CB6FF',

  text: '#F7F4EE',
  textSecondary: 'rgba(247, 244, 238, 0.68)',
  textMuted: 'rgba(247, 244, 238, 0.42)',
  textInverse: '#12160A',

  white: '#F7F4EE',
  transparent: 'transparent',

  priorityLow: '#3EE0A0',
  priorityMedium: '#F5B942',
  priorityHigh: '#FF6B8A',

  categoryColors: {
    Health: '#3EE0A0',
    Fitness: '#C8F54A',
    Mindfulness: '#C9A0FF',
    Learning: '#F5B942',
    Social: '#FF8FA3',
    Finance: '#7DDE92',
    Productivity: '#6CB6FF',
    Nutrition: '#C6E36A',
    Sleep: '#8B7CFF',
    Other: '#B7A99A',
    Work: '#6CB6FF',
    Personal: '#FF8FA3',
  } as Record<string, string>,

  tabBar: '#0E1424',
  tabBarBorder: 'rgba(247, 244, 238, 0.08)',
  tabActive: '#C8F54A',
  tabInactive: 'rgba(247, 244, 238, 0.38)',
};

/** The one color that shifts through the day, so the app doesn't look identical at 8am and 9pm. */
export function dayPartColor(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return Colors.sky;
  if (hour < 17) return Colors.accent;
  return Colors.purple;
}

export function getCategoryColor(category: string): string {
  return Colors.categoryColors[category] ?? Colors.accent;
}

export type CategoryColor = keyof typeof Colors.categoryColors;
