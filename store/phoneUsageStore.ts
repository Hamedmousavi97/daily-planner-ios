import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PhoneUsageLog } from '../types';
import { format } from 'date-fns';

const STORAGE_KEY = '@dailyplanner_phoneusage';
const today = () => format(new Date(), 'yyyy-MM-dd');

interface PhoneUsageState {
  logs: PhoneUsageLog[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  logUsage: (date: string, totalMinutes: number, apps?: { name: string; minutes: number }[]) => void;
  logAppUsage: (date: string, appName: string, minutes: number) => void;
  getTodayLog: () => PhoneUsageLog | undefined;
  getLogForDate: (date: string) => PhoneUsageLog | undefined;
  getLast7Days: () => PhoneUsageLog[];
}

export const usePhoneUsageStore = create<PhoneUsageState>((set, get) => ({
  logs: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) set({ logs: JSON.parse(raw), hydrated: true });
      else set({ hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },

  logUsage: (date, totalMinutes, apps) => {
    set(state => {
      const existingLog = state.logs.find(l => l.date === date);
      // Preserve existing per-app entries unless explicitly provided
      const log: PhoneUsageLog = { date, totalMinutes, apps: apps ?? existingLog?.apps ?? [] };
      const existingIdx = state.logs.findIndex(l => l.date === date);
      const updated = existingIdx >= 0
        ? state.logs.map((l, i) => i === existingIdx ? log : l)
        : [...state.logs, log];
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { logs: updated };
    });
  },

  logAppUsage: (date, appName, minutes) => {
    set(state => {
      const existingLog = state.logs.find(l => l.date === date);
      const apps = existingLog ? [...existingLog.apps] : [];
      const idx = apps.findIndex(a => a.name === appName);
      if (idx >= 0) apps[idx] = { name: appName, minutes };
      else apps.push({ name: appName, minutes });
      // Total stays independent — only updated via logUsage
      const log: PhoneUsageLog = { date, totalMinutes: existingLog?.totalMinutes ?? 0, apps };
      const existingIdx = state.logs.findIndex(l => l.date === date);
      const updated = existingIdx >= 0
        ? state.logs.map((l, i) => i === existingIdx ? log : l)
        : [...state.logs, log];
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { logs: updated };
    });
  },

  getTodayLog: () => get().logs.find(l => l.date === today()),

  getLogForDate: (date) => get().logs.find(l => l.date === date),

  getLast7Days: () => {
    const logs = get().logs;
    const result: PhoneUsageLog[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = format(d, 'yyyy-MM-dd');
      const found = logs.find(l => l.date === key);
      if (found) result.push(found);
    }
    return result;
  },
}));
