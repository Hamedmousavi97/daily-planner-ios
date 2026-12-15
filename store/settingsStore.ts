import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Settings, NewsCategory } from '../types';

const STORAGE_KEY = '@dailyplanner_settings';

const defaultSettings: Settings = {
  notificationsEnabled: true,
  dailyBriefingEnabled: true,
  dailyBriefingTime: '08:00',
  endOfDayReminderEnabled: true,
  endOfDayReminderTime: '21:00',
  newsCategories: ['general', 'technology', 'health'],
  phoneUsageGoalMinutes: 120,
  weatherApiKey: process.env.EXPO_PUBLIC_WEATHER_API_KEY ?? '',
  newsApiKey: process.env.EXPO_PUBLIC_NEWS_API_KEY ?? '',
  openRouterApiKey: process.env.EXPO_PUBLIC_OPENROUTER_API_KEY ?? '',
  weatherLocationCity: '',
  onboardingComplete: false,
  todayFocus: '',
  todayFocusDate: '',
  trackedApps: [],
};

interface SettingsState {
  settings: Settings;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  updateSettings: (updates: Partial<Settings>) => void;
  resetSettings: () => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: defaultSettings,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved: Partial<Settings> = JSON.parse(raw);
        set({ settings: { ...defaultSettings, ...saved }, hydrated: true });
      } else {
        set({ hydrated: true });
      }
    } catch {
      set({ hydrated: true });
    }
  },

  updateSettings: (updates) => {
    set(state => {
      const updated = { ...state.settings, ...updates };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { settings: updated };
    });
  },

  resetSettings: () => {
    AsyncStorage.removeItem(STORAGE_KEY);
    set({ settings: defaultSettings });
  },
}));
