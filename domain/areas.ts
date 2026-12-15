export const TASK_AREAS = ['Work', 'Personal', 'Health', 'Finance', 'Learning', 'Other'] as const;

export const HABIT_AREAS = [
  'Health', 'Fitness', 'Mindfulness', 'Learning', 'Social',
  'Finance', 'Productivity', 'Nutrition', 'Sleep', 'Other',
] as const;

export type TaskArea = (typeof TASK_AREAS)[number];
