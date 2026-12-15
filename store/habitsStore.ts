import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Habit, ChildHabit } from '../types';
import { todayKey } from '../domain/dates';
import {
  isHabitDoneOnDate,
  prepareHabit,
  setHabitCount,
  toggleBinaryCompletion,
  toggleChildCompletion as toggleChildRecord,
} from '../domain/habits';
import { cancelHabitNotifications, cancelOrphanedNotifications } from '../utils/notifications';

const STORAGE_KEY = '@dailyplanner_habits';

function persist(habits: Habit[]): Habit[] {
  const today = todayKey();
  const next = habits.map(habit => prepareHabit(habit, today));
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

interface HabitsState {
  habits: Habit[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addHabit: (habit: Omit<Habit, 'streak' | 'longestStreak' | 'completions' | 'createdAt'> & { id?: string }) => void;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleCompletion: (habitId: string, date?: string) => void;
  toggleChildCompletion: (habitId: string, childId: string, date?: string) => void;
  addChild: (habitId: string, child: Omit<ChildHabit, 'id'>) => void;
  removeChild: (habitId: string, childId: string) => void;
  getCompletionForDate: (habitId: string, date: string) => boolean;
  toggleCompletionForDate: (habitId: string, date: string) => void;
  logHabitCount: (habitId: string, count: number, date?: string) => void;
}

export const useHabitsStore = create<HabitsState>((set, get) => ({
  habits: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const habits: Habit[] = JSON.parse(raw);
        const updated = persist(habits);
        set({ habits: updated, hydrated: true });
        cancelOrphanedNotifications(new Set(updated.map(h => h.id))).catch(() => {});
      } else {
        set({ hydrated: true });
      }
    } catch {
      set({ hydrated: true });
    }
  },

  addHabit: (habitData) => {
    const habit: Habit = {
      ...habitData,
      id: habitData.id || Date.now().toString(),
      streak: 0,
      longestStreak: 0,
      completions: {},
      createdAt: new Date().toISOString(),
    };
    set(state => ({ habits: persist([...state.habits, habit]) }));
  },

  updateHabit: (id, updates) => {
    if (updates.isActive === false) cancelHabitNotifications(id).catch(() => {});
    set(state => ({
      habits: persist(state.habits.map(habit => habit.id === id ? { ...habit, ...updates } : habit)),
    }));
  },

  deleteHabit: (id) => {
    cancelHabitNotifications(id).catch(() => {});
    set(state => ({ habits: persist(state.habits.filter(habit => habit.id !== id)) }));
  },

  toggleCompletion: (habitId, date) => {
    const d = date || todayKey();
    set(state => ({
      habits: persist(state.habits.map(habit =>
        habit.id === habitId ? { ...habit, completions: toggleBinaryCompletion(habit, d) } : habit
      )),
    }));
  },

  toggleChildCompletion: (habitId, childId, date) => {
    const d = date || todayKey();
    set(state => ({
      habits: persist(state.habits.map(habit =>
        habit.id === habitId ? { ...habit, completions: toggleChildRecord(habit, childId, d) } : habit
      )),
    }));
  },

  addChild: (habitId, childData) => {
    const child: ChildHabit = { ...childData, id: Date.now().toString() };
    set(state => ({
      habits: persist(state.habits.map(habit =>
        habit.id === habitId ? { ...habit, children: [...(habit.children ?? []), child] } : habit
      )),
    }));
  },

  removeChild: (habitId, childId) => {
    set(state => ({
      habits: persist(state.habits.map(habit =>
        habit.id === habitId
          ? { ...habit, children: (habit.children ?? []).filter(child => child.id !== childId) }
          : habit
      )),
    }));
  },

  getCompletionForDate: (habitId, date) => {
    const habit = get().habits.find(item => item.id === habitId);
    return habit ? isHabitDoneOnDate(habit, date) : false;
  },

  toggleCompletionForDate: (habitId, date) => {
    get().toggleCompletion(habitId, date);
  },

  logHabitCount: (habitId, count, date) => {
    const d = date || todayKey();
    set(state => ({
      habits: persist(state.habits.map(habit =>
        habit.id === habitId ? { ...habit, completions: setHabitCount(habit, d, count) } : habit
      )),
    }));
  },
}));
