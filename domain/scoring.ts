import { Habit, PhoneUsageLog, Todo } from '../types';
import { isHabitDoneOnDate } from './habits';
import { priorityWeight, taskCredit, tasksForDay } from './todos';

export const HABIT_MAX = 40;
export const TASK_MAX = 30;
export const SCREEN_MAX = 30;

export interface ScorePart {
  earned: number;
  max: number;
  /** False when this part has nothing to measure, so it is left out of the day. */
  included: boolean;
}

export interface DayScore {
  date: string;
  habits: ScorePart;
  tasks: ScorePart;
  screen: ScorePart;
  /** 0–100 across the parts that were actually measured. Null when nothing was measured. */
  total: number | null;
}

export function habitScore(habits: Habit[], date: string): ScorePart {
  const active = habits.filter(habit => habit.isActive);
  if (active.length === 0) return { earned: 0, max: HABIT_MAX, included: false };

  let earned = 0;
  let max = 0;
  active.forEach(habit => {
    const points = habit.pointsPerCompletion || 1;
    max += points;
    if (habit.completionMode === 'count' && habit.type !== 'bad') {
      const count = typeof habit.completions[date] === 'number' ? habit.completions[date] as number : 0;
      earned += points * Math.min(1, count / (habit.targetCount || 1));
    } else if (isHabitDoneOnDate(habit, date)) {
      earned += points;
    } else if (habit.type === 'bad') {
      earned -= points;
    }
  });

  const scaled = max > 0 ? Math.max(0, Math.round((earned / max) * HABIT_MAX)) : 0;
  return { earned: scaled, max: HABIT_MAX, included: true };
}

export function taskScore(todos: Todo[], date: string, today: string): ScorePart {
  const tasks = tasksForDay(todos, date, today);
  if (tasks.length === 0) return { earned: 0, max: TASK_MAX, included: false };

  let earned = 0;
  let max = 0;
  tasks.forEach(task => {
    const weight = priorityWeight(task.priority);
    max += weight;
    earned += taskCredit(task, date);
  });

  const scaled = max > 0 ? Math.min(TASK_MAX, Math.round((earned / max) * TASK_MAX)) : 0;
  return { earned: scaled, max: TASK_MAX, included: true };
}

export function screenScore(log: PhoneUsageLog | undefined, goalMinutes: number): ScorePart {
  if (!log) return { earned: 0, max: SCREEN_MAX, included: false };
  if (log.totalMinutes <= goalMinutes) return { earned: SCREEN_MAX, max: SCREEN_MAX, included: true };
  const over = log.totalMinutes - goalMinutes;
  const penalty = Math.min(SCREEN_MAX, Math.round((over / Math.max(goalMinutes, 1)) * SCREEN_MAX));
  return { earned: Math.max(0, SCREEN_MAX - penalty), max: SCREEN_MAX, included: true };
}

/**
 * One day score for Today, Progress, and the calendar.
 * A part with no data is left out and the rest are scaled to 100.
 * A missing screen-time log is not a zero.
 */
export function scoreDay(input: {
  habits: Habit[];
  todos: Todo[];
  phoneLog: PhoneUsageLog | undefined;
  goalMinutes: number;
  date: string;
  today?: string;
}): DayScore {
  const today = input.today ?? input.date;
  const habits = habitScore(input.habits, input.date);
  const tasks = taskScore(input.todos, input.date, today);
  const screen = screenScore(input.phoneLog, input.goalMinutes);
  const parts = [habits, tasks, screen].filter(part => part.included);
  const weight = parts.reduce((sum, part) => sum + part.max, 0);
  const earned = parts.reduce((sum, part) => sum + part.earned, 0);
  const total = weight > 0 ? Math.round((earned / weight) * 100) : null;
  return { date: input.date, habits, tasks, screen, total };
}
