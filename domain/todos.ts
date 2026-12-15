import { Todo, TodoPriority } from '../types';

export function priorityWeight(priority: TodoPriority): number {
  if (priority === 'high') return 3;
  if (priority === 'medium') return 2;
  return 1;
}

export function isTodoDoneOnDate(todo: Todo, date: string): boolean {
  if (todo.type === 'daily') return todo.completedDates.includes(date);
  return todo.completedAt === date;
}

/**
 * Tasks that belong to a calendar day.
 * Daily tasks belong every day.
 * An open one-time task belongs on its due date, and also on today when it
 * has no date or is overdue. Future due dates stay off today.
 * Undated open tasks are not copied onto past days.
 */
export function taskCountsOnDate(todo: Todo, date: string, today: string): boolean {
  if (todo.type === 'daily') return true;
  if (todo.completedAt === date) return true;
  if (todo.completed) return false;
  if (todo.dueDate === date) return true;
  if (date === today && (!todo.dueDate || todo.dueDate < today)) return true;
  return false;
}

export function tasksForDay(todos: Todo[], date: string, today: string): Todo[] {
  return todos.filter(todo => taskCountsOnDate(todo, date, today));
}

function compareForToday(a: Todo, b: Todo, today: string): number {
  const aDone = isTodoDoneOnDate(a, today) ? 1 : 0;
  const bDone = isTodoDoneOnDate(b, today) ? 1 : 0;
  if (aDone !== bDone) return aDone - bDone;

  const aOverdue = a.type === 'one-time' && !!a.dueDate && a.dueDate < today ? 0 : 1;
  const bOverdue = b.type === 'one-time' && !!b.dueDate && b.dueDate < today ? 0 : 1;
  if (aOverdue !== bOverdue) return aOverdue - bOverdue;

  const byPriority = priorityWeight(b.priority) - priorityWeight(a.priority);
  if (byPriority !== 0) return byPriority;

  return (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99');
}

export function tasksForToday(todos: Todo[], today: string): Todo[] {
  return tasksForDay(todos, today, today)
    .slice()
    .sort((a, b) => compareForToday(a, b, today));
}

export function upcomingTasks(todos: Todo[], today: string): Todo[] {
  return todos
    .filter(todo => todo.type === 'one-time' && !todo.completed && !!todo.dueDate && todo.dueDate > today)
    .slice()
    .sort((a, b) => {
      const byDate = (a.dueDate ?? '').localeCompare(b.dueDate ?? '');
      if (byDate !== 0) return byDate;
      return priorityWeight(b.priority) - priorityWeight(a.priority);
    });
}

/** Share of this task's weight earned on a date. Finished = full weight. Partial subtasks earn 80%. */
export function taskCredit(todo: Todo, date: string): number {
  const weight = priorityWeight(todo.priority);
  if (isTodoDoneOnDate(todo, date)) return weight;
  const subtasks = todo.subtasks ?? [];
  if (subtasks.length === 0) return 0;
  const countsToday = todo.type !== 'daily' || todo.subtasksDate === date;
  if (!countsToday) return 0;
  const ratio = subtasks.filter(subtask => subtask.completed).length / subtasks.length;
  return weight * ratio * 0.8;
}
