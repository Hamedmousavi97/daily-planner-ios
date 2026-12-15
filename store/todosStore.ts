import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Todo, SubTask } from '../types';
import { format, subDays } from 'date-fns';
import { todayKey } from '../domain/dates';
import { tasksForToday, upcomingTasks } from '../domain/todos';

const STORAGE_KEY = '@dailyplanner_todos';
const today = () => todayKey();

interface TodosState {
  todos: Todo[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addTodo: (todo: Omit<Todo, 'id' | 'completed' | 'completedDates' | 'createdAt' | 'subtasks'>) => void;
  updateTodo: (id: string, updates: Partial<Todo>) => void;
  deleteTodo: (id: string) => void;
  toggleTodo: (id: string) => void;
  toggleTodoForDate: (id: string, date: string) => void;
  toggleSubTask: (todoId: string, subtaskId: string) => void;
  addSubTask: (todoId: string, title: string) => void;
  deleteSubTask: (todoId: string, subtaskId: string) => void;
  getTodayTodos: () => Todo[];
  getUpcomingTodos: () => Todo[];
  getCompletionHistory: (days: number) => Array<{ date: string; label: string; todos: Todo[] }>;
}

export const useTodosStore = create<TodosState>((set, get) => ({
  todos: [],
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const todos: Todo[] = JSON.parse(raw);
        // Migrate: ensure all todos have subtasks array
        const migrated = todos.map(t => ({ ...t, subtasks: t.subtasks ?? [] }));
        set({ todos: migrated, hydrated: true });
      } else {
        set({ hydrated: true });
      }
    } catch {
      set({ hydrated: true });
    }
  },

  addTodo: (todoData) => {
    const todo: Todo = {
      ...todoData,
      id: Date.now().toString(),
      completed: false,
      completedDates: [],
      createdAt: new Date().toISOString(),
      subtasks: [],
    };
    set(state => {
      const updated = [...state.todos, todo];
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  updateTodo: (id, updates) => {
    set(state => {
      const updated = state.todos.map(t => t.id === id ? { ...t, ...updates } : t);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  deleteTodo: (id) => {
    set(state => {
      const updated = state.todos.filter(t => t.id !== id);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  toggleTodo: (id) => {
    const d = today();
    set(state => {
      const updated = state.todos.map(t => {
        if (t.id !== id) return t;
        if (t.type === 'daily') {
          const alreadyDone = t.completedDates.includes(d);
          return {
            ...t,
            completed: !alreadyDone,
            completedDates: alreadyDone
              ? t.completedDates.filter(x => x !== d)
              : [...t.completedDates, d],
          };
        }
        const nowCompleted = !t.completed;
        return { ...t, completed: nowCompleted, completedAt: nowCompleted ? d : undefined };
      });
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  toggleTodoForDate: (id, date) => {
    set(state => {
      const updated = state.todos.map(t => {
        if (t.id !== id || t.type !== 'daily') return t;
        const alreadyDone = t.completedDates.includes(date);
        return {
          ...t,
          completed: !alreadyDone,
          completedDates: alreadyDone
            ? t.completedDates.filter(x => x !== date)
            : [...t.completedDates, date],
        };
      });
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  toggleSubTask: (todoId, subtaskId) => {
    const d = today();
    set(state => {
      const updated = state.todos.map(t => {
        if (t.id !== todoId) return t;
        // For daily todos, reset all subtask completions when a new day begins
        const baseSubtasks = (t.type === 'daily' && t.subtasksDate !== d)
          ? (t.subtasks ?? []).map(s => ({ ...s, completed: false }))
          : (t.subtasks ?? []);
        const newSubtasks = baseSubtasks.map(s =>
          s.id === subtaskId ? { ...s, completed: !s.completed } : s
        );
        const allDone = newSubtasks.length > 0 && newSubtasks.every(s => s.completed);
        let newTodo: Todo = { ...t, subtasks: newSubtasks, subtasksDate: d };
        if (allDone) {
          if (t.type === 'daily' && !t.completedDates.includes(d)) {
            newTodo = { ...newTodo, completedDates: [...t.completedDates, d], completed: true };
          } else if (t.type === 'one-time') {
            newTodo = { ...newTodo, completed: true, completedAt: d };
          }
        }
        return newTodo;
      });
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  addSubTask: (todoId, title) => {
    const subtask: SubTask = { id: Date.now().toString(), title: title.trim(), completed: false };
    set(state => {
      const updated = state.todos.map(t =>
        t.id === todoId ? { ...t, subtasks: [...(t.subtasks ?? []), subtask] } : t
      );
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  deleteSubTask: (todoId, subtaskId) => {
    set(state => {
      const updated = state.todos.map(t =>
        t.id === todoId
          ? { ...t, subtasks: (t.subtasks ?? []).filter(s => s.id !== subtaskId) }
          : t
      );
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return { todos: updated };
    });
  },

  getTodayTodos: () => tasksForToday(get().todos, today()),

  getUpcomingTodos: () => upcomingTasks(get().todos, today()),

  getCompletionHistory: (days) => {
    const { todos } = get();
    const result: Array<{ date: string; label: string; todos: Todo[] }> = [];
    for (let i = 1; i <= days; i++) {
      const date = subDays(new Date(), i);
      const dateStr = format(date, 'yyyy-MM-dd');
      const completed = todos.filter(t => {
        if (t.type === 'daily') return t.completedDates.includes(dateStr);
        return t.completedAt === dateStr;
      });
      if (completed.length > 0) {
        const label = i === 1 ? 'Yesterday' : format(date, 'EEEE, MMM d');
        result.push({ date: dateStr, label, todos: completed });
      }
    }
    return result;
  },

}));
