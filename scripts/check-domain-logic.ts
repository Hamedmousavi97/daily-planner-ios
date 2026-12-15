import assert from 'node:assert/strict';
import { Habit, Todo } from '../types';
import { shiftDate } from '../domain/dates';
import {
  currentStreak,
  isHabitDoneOnDate,
  setHabitCount,
  streakGap,
  toggleBinaryCompletion,
} from '../domain/habits';
import { scoreDay } from '../domain/scoring';
import { tasksForToday, upcomingTasks } from '../domain/todos';

const TODAY = '2026-09-26';

function habit(partial: Partial<Habit> & Pick<Habit, 'type' | 'completions'>): Habit {
  return {
    id: 'h',
    name: 'Read',
    description: '',
    category: 'Learning',
    icon: 'book',
    color: '#000',
    streak: 0,
    longestStreak: 0,
    notification: { enabled: false, times: [] },
    children: [],
    createdAt: '2026-09-01T00:00:00.000Z',
    isActive: true,
    pointsPerCompletion: 1,
    targetCount: 1,
    completionMode: 'binary',
    ...partial,
  };
}

function task(partial: Partial<Todo> & Pick<Todo, 'title' | 'type'>): Todo {
  return {
    id: partial.title,
    description: '',
    category: 'Work',
    priority: 'medium',
    completed: false,
    completedDates: [],
    createdAt: '2026-09-01T00:00:00.000Z',
    subtasks: [],
    ...partial,
  };
}

const yesterday = shiftDate(TODAY, -1);
const dayBefore = shiftDate(TODAY, -2);
const tomorrow = shiftDate(TODAY, 1);

const openToday = habit({
  type: 'good',
  completions: { [dayBefore]: true, [yesterday]: true },
});
assert.equal(currentStreak(openToday, TODAY), 2, 'unchecked today keeps the streak');

const missedYesterday = habit({
  type: 'good',
  completions: { [dayBefore]: true },
});
assert.equal(currentStreak(missedYesterday, TODAY), 0, 'a missed yesterday breaks the streak');
assert.equal(streakGap(missedYesterday, TODAY)?.daysMissed, 1);

const counted = habit({
  type: 'good',
  completionMode: 'count',
  targetCount: 5,
  completions: { [yesterday]: 2, [dayBefore]: 5 },
});
assert.equal(isHabitDoneOnDate(counted, yesterday), false);
assert.equal(currentStreak(counted, TODAY), 0, 'a partial day breaks the streak');

const metTarget = habit({
  type: 'good',
  completionMode: 'count',
  targetCount: 5,
  completions: { [yesterday]: 5, [dayBefore]: 5 },
});
assert.equal(currentStreak(metTarget, TODAY), 2, 'meeting the target keeps the streak while today is still open');

const slipped = habit({
  type: 'bad',
  name: 'Scrolling',
  completions: { [TODAY]: true, [yesterday]: false },
});
assert.equal(currentStreak(slipped, TODAY), 0, 'a slip today ends the run');
assert.equal(streakGap(slipped, TODAY)?.daysMissed, 1);

const clean = habit({
  type: 'bad',
  name: 'Scrolling',
  completions: {},
});
assert.equal(isHabitDoneOnDate(clean, TODAY), true);
assert.ok(currentStreak(clean, TODAY) > 0);

const cleared = toggleBinaryCompletion(
  habit({ type: 'good', completions: { [TODAY]: true } }),
  TODAY,
);
assert.equal(TODAY in cleared, false, 'unchecking removes the day instead of storing false');

const countedOff = setHabitCount(counted, yesterday, 0);
assert.equal(yesterday in countedOff, false);

const todos: Todo[] = [
  task({ title: 'Inbox', type: 'one-time' }),
  task({ title: 'Overdue', type: 'one-time', dueDate: yesterday, priority: 'high' }),
  task({ title: 'Due today', type: 'one-time', dueDate: TODAY }),
  task({ title: 'Later', type: 'one-time', dueDate: tomorrow }),
  task({ title: 'Done yesterday', type: 'one-time', completed: true, completedAt: yesterday, dueDate: yesterday }),
  task({ title: 'Daily', type: 'daily' }),
];

const todayTitles = tasksForToday(todos, TODAY).map(item => item.title);
assert.deepEqual(todayTitles.includes('Later'), false);
assert.deepEqual(todayTitles.includes('Done yesterday'), false);
assert.deepEqual(todayTitles.includes('Overdue'), true);
assert.deepEqual(todayTitles.includes('Inbox'), true);
assert.equal(todayTitles[0], 'Overdue', 'overdue high-priority work comes first');
assert.deepEqual(upcomingTasks(todos, TODAY).map(item => item.title), ['Later']);

const fullHabits = [habit({ type: 'good', completions: { [TODAY]: true } })];
const fullTasks = [task({ title: 'Daily', type: 'daily', completedDates: [TODAY] })];
const withoutPhone = scoreDay({
  habits: fullHabits,
  todos: fullTasks,
  phoneLog: undefined,
  goalMinutes: 120,
  date: TODAY,
});
assert.equal(withoutPhone.screen.included, false);
assert.equal(withoutPhone.total, 100, 'a missing screen log does not zero the day');

const emptyPhoneDay = scoreDay({
  habits: [habit({ type: 'good', completions: {} })],
  todos: fullTasks,
  phoneLog: undefined,
  goalMinutes: 120,
  date: TODAY,
});
assert.equal(emptyPhoneDay.habits.earned, 0);
assert.notEqual(emptyPhoneDay.total, 0, 'tasks still count when screen time is missing');

const logged = scoreDay({
  habits: fullHabits,
  todos: fullTasks,
  phoneLog: { date: TODAY, totalMinutes: 200, apps: [] },
  goalMinutes: 100,
  date: TODAY,
});
assert.equal(logged.screen.included, true);
assert.ok((logged.screen.earned ?? 0) < 30);

const nothing = scoreDay({
  habits: [],
  todos: [],
  phoneLog: undefined,
  goalMinutes: 120,
  date: TODAY,
});
assert.equal(nothing.total, null);

console.log('domain logic ok');
