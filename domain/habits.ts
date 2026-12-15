import { Habit, HabitCompletion } from '../types';
import { createdOn, shiftDate } from './dates';

/** A bad habit was logged as happening on this date. */
export function hasSlipped(habit: Habit, date: string): boolean {
  const value = habit.completions[date];
  if (typeof value === 'number') return value > 0;
  return value === true;
}

/**
 * The habit was a success on this date.
 * Good habits need a real completion (count habits need the target).
 * Bad habits succeed when they were not logged as a slip.
 */
export function isHabitDoneOnDate(habit: Habit, date: string): boolean {
  if (habit.type === 'bad') return !hasSlipped(habit, date);
  if (habit.completionMode === 'count') {
    const count = typeof habit.completions[date] === 'number' ? habit.completions[date] as number : 0;
    return count >= (habit.targetCount || 1);
  }
  return habit.completions[date] === true;
}

/**
 * Consecutive successful days.
 * A good habit that is still open today does not break the run —
 * the streak is counted through yesterday until it is checked off.
 * A bad habit logged today ends the run immediately.
 */
export function currentStreak(habit: Habit, today: string): number {
  if (habit.type === 'bad' && hasSlipped(habit, today)) return 0;

  let cursor = today;
  if (habit.type !== 'bad' && !isHabitDoneOnDate(habit, today)) {
    cursor = shiftDate(today, -1);
  }

  const created = createdOn(habit.createdAt);
  let streak = 0;
  while (cursor >= created && streak < 4000) {
    if (!isHabitDoneOnDate(habit, cursor)) break;
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }
  return streak;
}

/**
 * A real miss after the habit had already succeeded at least once.
 * Today stays open for good habits, so an unchecked morning is not a miss.
 */
export function streakGap(habit: Habit, today: string): { daysMissed: number } | null {
  if (!habit.isActive) return null;
  if (currentStreak(habit, today) > 0) return null;

  const created = createdOn(habit.createdAt);
  const todayFailed = habit.type === 'bad' && hasSlipped(habit, today);
  let cursor = todayFailed ? today : shiftDate(today, -1);
  let missed = 0;
  let foundEarlierSuccess = false;

  while (cursor >= created && missed < 60) {
    if (isHabitDoneOnDate(habit, cursor)) {
      foundEarlierSuccess = true;
      break;
    }
    missed += 1;
    cursor = shiftDate(cursor, -1);
  }

  if (!foundEarlierSuccess || missed === 0) return null;
  return { daysMissed: missed };
}

export function habitCountOnDate(habit: Habit, date: string): number {
  const value = habit.completions[date];
  return typeof value === 'number' ? value : 0;
}

export function toggleBinaryCompletion(habit: Habit, date: string): HabitCompletion {
  const next = { ...habit.completions };
  if (habit.completionMode === 'count') {
    if (isHabitDoneOnDate(habit, date)) delete next[date];
    else next[date] = habit.targetCount || 1;
    return next;
  }
  const marked = habit.type === 'bad' ? hasSlipped(habit, date) : habit.completions[date] === true;
  if (marked) delete next[date];
  else next[date] = true;
  return next;
}

export function toggleChildCompletion(habit: Habit, childId: string, date: string): HabitCompletion {
  const next = { ...habit.completions };
  const key = `${date}_child_${childId}`;
  const wasDone = next[key] === true;
  if (wasDone) delete next[key];
  else next[key] = true;

  const allDone = habit.children.length > 0 && habit.children.every(child =>
    child.id === childId ? !wasDone : next[`${date}_child_${child.id}`] === true
  );
  if (allDone) next[date] = true;
  else delete next[date];
  return next;
}

export function setHabitCount(habit: Habit, date: string, count: number): HabitCompletion {
  const next = { ...habit.completions };
  if (count <= 0) delete next[date];
  else next[date] = count;
  return next;
}

export function stampStreak(habit: Habit, today: string): Habit {
  const streak = currentStreak(habit, today);
  return {
    ...habit,
    streak,
    longestStreak: Math.max(habit.longestStreak || 0, streak),
  };
}

export function prepareHabit(habit: Habit, today: string): Habit {
  return stampStreak({
    ...habit,
    children: habit.children ?? [],
    completions: habit.completions ?? {},
    completionMode: habit.completionMode ?? 'binary',
    targetCount: habit.targetCount || 1,
    pointsPerCompletion: habit.pointsPerCompletion || 1,
    notification: habit.notification ?? { enabled: false, times: [] },
  }, today);
}
