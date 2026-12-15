import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { format, startOfWeek } from 'date-fns';
import { ChatMessage, AIBrief, AIWeeklyReview, AIHabitSuggestion, AIStreakRecovery } from '../types';
import {
  generateDailyBrief,
  generateWeeklyReview,
  generateHabitSuggestions,
  generateStreakRecovery,
  chatWithCoach,
} from '../services/aiCoach';

const STORAGE_KEY = '@dailyplanner_ai';

interface AIState {
  dailyBrief: AIBrief | null;
  weeklyReview: AIWeeklyReview | null;
  habitSuggestions: AIHabitSuggestion | null;
  streakRecoveries: AIStreakRecovery[];
  chatHistory: ChatMessage[];
  generating: boolean;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  persist: () => void;

  runDailyBrief: (context: string, apiKey: string) => Promise<void>;
  runWeeklyReview: (context: string, apiKey: string) => Promise<void>;
  runHabitSuggestions: (context: string, apiKey: string) => Promise<void>;
  runStreakRecovery: (habitId: string, habitName: string, daysMissed: number, context: string, apiKey: string) => Promise<void>;
  sendChat: (message: string, context: string, apiKey: string) => Promise<void>;
  clearChat: () => void;
  clearStreakRecovery: (habitId: string) => void;
}

export const useAIStore = create<AIState>((set, get) => ({
  dailyBrief: null,
  weeklyReview: null,
  habitSuggestions: null,
  streakRecoveries: [],
  chatHistory: [],
  generating: false,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        set({ ...saved, generating: false, hydrated: true });
      } else {
        set({ hydrated: true });
      }
    } catch {
      set({ hydrated: true });
    }
  },

  persist: () => {
    const { dailyBrief, weeklyReview, habitSuggestions, streakRecoveries, chatHistory } = get();
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({
      dailyBrief, weeklyReview, habitSuggestions, streakRecoveries,
      chatHistory: chatHistory.slice(-50), // keep last 50 messages
    }));
  },

  runDailyBrief: async (context, apiKey) => {
    set({ generating: true });
    try {
      const content = await generateDailyBrief(context, apiKey);
      set({ dailyBrief: { date: format(new Date(), 'yyyy-MM-dd'), content } });
      get().persist();
    } finally {
      set({ generating: false });
    }
  },

  runWeeklyReview: async (context, apiKey) => {
    set({ generating: true });
    try {
      const content = await generateWeeklyReview(context, apiKey);
      const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
      set({ weeklyReview: { weekStart, content } });
      get().persist();
    } finally {
      set({ generating: false });
    }
  },

  runHabitSuggestions: async (context, apiKey) => {
    set({ generating: true });
    try {
      const content = await generateHabitSuggestions(context, apiKey);
      set({ habitSuggestions: { generatedAt: new Date().toISOString(), content } });
      get().persist();
    } finally {
      set({ generating: false });
    }
  },

  runStreakRecovery: async (habitId, habitName, daysMissed, context, apiKey) => {
    set({ generating: true });
    try {
      const plan = await generateStreakRecovery(habitName, daysMissed, context, apiKey);
      const recovery: AIStreakRecovery = {
        habitId, habitName, plan, generatedAt: new Date().toISOString(),
      };
      set(state => ({
        streakRecoveries: [
          ...state.streakRecoveries.filter(r => r.habitId !== habitId),
          recovery,
        ],
      }));
      get().persist();
    } finally {
      set({ generating: false });
    }
  },

  sendChat: async (message, context, apiKey) => {
    const prior = get().chatHistory.slice(-10);
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    };
    set(state => ({ chatHistory: [...state.chatHistory, userMsg], generating: true }));
    try {
      const reply = await chatWithCoach(message, prior, context, apiKey);
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
      };
      set(state => ({ chatHistory: [...state.chatHistory, assistantMsg] }));
      get().persist();
    } finally {
      set({ generating: false });
    }
  },

  clearChat: () => {
    set({ chatHistory: [] });
    get().persist();
  },

  clearStreakRecovery: (habitId) => {
    set(state => ({ streakRecoveries: state.streakRecoveries.filter(r => r.habitId !== habitId) }));
    get().persist();
  },
}));
