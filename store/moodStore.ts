import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MoodEntry, MoodLevel } from '../types';
import { format } from 'date-fns';

const STORAGE_KEY = '@dailyplanner_mood';
const today = () => format(new Date(), 'yyyy-MM-dd');

interface MoodState {
  entries: MoodEntry[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  logMood: (mood: MoodLevel, note?: string) => void;
  getTodayMood: () => MoodEntry | undefined;
  getRecentMoods: (days: number) => (MoodEntry | null)[];
}

export const useMoodStore = create<MoodState>((set, get) => ({
  entries: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) set({ entries: JSON.parse(raw), hydrated: true });
      else set({ hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  logMood: (mood, note) => {
    const date = today();
    set(state => {
      const existing = state.entries.findIndex(e => e.date === date);
      const entry: MoodEntry = { date, mood, note };
      const updated = existing >= 0
        ? state.entries.map((e, i) => i === existing ? entry : e)
        : [...state.entries, entry];
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { entries: updated };
    });
  },

  getTodayMood: () => get().entries.find(e => e.date === today()),

  getRecentMoods: (days) => {
    const entries = get().entries;
    return Array.from({ length: days }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (days - 1 - i));
      const key = format(d, 'yyyy-MM-dd');
      return entries.find(e => e.date === key) ?? null;
    });
  },
}));
