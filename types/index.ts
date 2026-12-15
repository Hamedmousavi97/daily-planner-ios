export interface ChildHabit {
  id: string;
  name: string;
  time: string; // HH:MM
  notificationId?: string;
}

export interface HabitCompletion {
  [date: string]: boolean | number; // date YYYY-MM-DD -> true or count
}

export interface HabitNotification {
  enabled: boolean;
  times: string[]; // HH:MM
}

export type HabitCategory = string; // includes built-ins + any custom category

export interface Habit {
  id: string;
  name: string;
  description: string;
  type: 'good' | 'bad';
  category: HabitCategory;
  icon: string;
  color: string;
  streak: number;
  longestStreak: number;
  completions: HabitCompletion;
  notification: HabitNotification;
  linkedApp?: string; // URL scheme e.g. "journalapp://"
  linkedAppName?: string;
  children: ChildHabit[];
  createdAt: string;
  isActive: boolean;
  pointsPerCompletion: number;
  targetCount: number; // 1 for binary, >1 for counted
  completionMode: 'binary' | 'count'; // binary = done/not-done, count = numeric entry
  unit?: string; // display unit e.g. "reps", "cal", "min"
}

export type TodoPriority = 'low' | 'medium' | 'high';
export type TodoType = 'daily' | 'one-time';

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Todo {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: TodoPriority;
  type: TodoType;
  completed: boolean;
  completedDates: string[]; // YYYY-MM-DD
  dueDate?: string;
  createdAt: string;
  subtasks: SubTask[];
  subtasksDate?: string; // YYYY-MM-DD — tracks when subtasks were last toggled (used to reset daily todo subtasks each new day)
  completedAt?: string;  // YYYY-MM-DD — date a one-time todo was completed (drives history log)
}

export type NewsCategory =
  | 'general'
  | 'business'
  | 'technology'
  | 'health'
  | 'science'
  | 'sports'
  | 'entertainment';

export interface WeatherData {
  city: string;
  temp: number;
  feelsLike: number;
  description: string;
  humidity: number;
  windSpeed: number;
  icon: string;
  high: number;
  low: number;
  sunrise?: number; // unix timestamp
  sunset?: number;  // unix timestamp
  pressure?: number; // hPa
  visibility?: number; // meters
}

export interface WeatherForecastDay {
  date: string;    // YYYY-MM-DD
  dayLabel: string; // "Mon", "Tue" etc.
  high: number;
  low: number;
  icon: string;
  description: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  source: string;
  publishedAt: string;
  imageUrl?: string;
  category: string;
}

export interface PhoneUsageLog {
  date: string; // YYYY-MM-DD
  totalMinutes: number;
  apps: { name: string; minutes: number }[];
}

export interface DayScore {
  date: string;
  habitsScore: number; // 0-40
  todosScore: number; // 0-30
  phoneUsageScore: number; // 0-30
  totalScore: number; // 0-100
  habitsCompleted: number;
  habitsTotalActive: number;
  todosCompleted: number;
  todosTotal: number;
}

export type MoodLevel = 1 | 2 | 3 | 4 | 5;

export interface MoodEntry {
  date: string; // YYYY-MM-DD
  mood: MoodLevel;
  note?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AIBrief {
  date: string;
  content: string;
}

export interface AIWeeklyReview {
  weekStart: string;
  content: string;
}

export interface AIHabitSuggestion {
  generatedAt: string;
  content: string;
}

export interface AIStreakRecovery {
  habitId: string;
  habitName: string;
  plan: string;
  generatedAt: string;
}

export interface Settings {
  notificationsEnabled: boolean;
  dailyBriefingEnabled: boolean;
  dailyBriefingTime: string; // HH:MM
  endOfDayReminderEnabled: boolean;
  endOfDayReminderTime: string; // HH:MM
  newsCategories: NewsCategory[];
  phoneUsageGoalMinutes: number;
  weatherApiKey: string;
  newsApiKey: string;
  openRouterApiKey: string;
  weatherLocationCity: string;
  weatherLocationLat?: number;
  weatherLocationLon?: number;
  onboardingComplete: boolean;
  todayFocus: string;
  todayFocusDate: string; // YYYY-MM-DD - clears focus when date changes
  trackedApps: string[]; // app names to individually track screen time
}
