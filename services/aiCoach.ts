import { format, subDays } from 'date-fns';
import { Habit, Todo, MoodEntry, PhoneUsageLog, ChatMessage } from '../types';
import { shiftDate, todayKey } from '../domain/dates';
import { currentStreak, isHabitDoneOnDate } from '../domain/habits';
import { isTodoDoneOnDate, tasksForToday, upcomingTasks } from '../domain/todos';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MODEL = 'anthropic/claude-3.5-haiku';

export async function callAI(
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  apiKey: string
): Promise<string> {
  const res = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'com.dailyplanner.app',
      'X-Title': 'DailyPlanner',
    },
    body: JSON.stringify({ model: MODEL, messages, max_tokens: 800 }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`AI request failed: ${err}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? 'No response received.';
}

export function buildUserContext(params: {
  habits: Habit[];
  todos: Todo[];
  moods: (MoodEntry | null)[];
  phoneLogs: PhoneUsageLog[];
  phoneGoalMinutes: number;
  todayFocus: string;
}): string {
  const { habits, todos, moods, phoneLogs, phoneGoalMinutes, todayFocus } = params;
  const today = todayKey();
  const last7 = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6));

  const activeHabits = habits.filter(h => h.isActive);

  const habitLines = activeHabits.map(h => {
    const doneCount = last7.filter(d => isHabitDoneOnDate(h, d)).length;
    const todayDone = isHabitDoneOnDate(h, today);
    const todayState = h.type === 'bad'
      ? (todayDone ? 'avoided' : 'slipped')
      : (todayDone ? 'done' : 'open');
    return `  - ${h.name} (${h.type}, ${h.category}): ${doneCount}/7 days, streak ${currentStreak(h, today)}d, today: ${todayState}`;
  }).join('\n');

  const todayTasks = tasksForToday(todos, today);
  const later = upcomingTasks(todos, today);
  const completedToday = todayTasks.filter(t => isTodoDoneOnDate(t, today)).length;
  const todoLines = todayTasks.slice(0, 15).map(t => {
    const overdue = t.type === 'one-time' && t.dueDate && t.dueDate < today && !isTodoDoneOnDate(t, today);
    const due = t.dueDate ? `, due ${t.dueDate}` : '';
    const state = isTodoDoneOnDate(t, today) ? 'done' : 'open';
    return `  - [${state}] [${t.priority}] ${t.title} (${t.category}${t.type === 'daily' ? ', daily' : ''}${due}${overdue ? ', overdue' : ''})`;
  }).join('\n');

  // Mood summary
  const moodEmojis = ['', '😞', '😕', '😐', '🙂', '😄'];
  const moodLines = moods.map((m, i) => {
    const d = format(subDays(new Date(), 6 - i), 'EEE');
    return m ? `${d}: ${moodEmojis[m.mood]}(${m.mood}/5)${m.note ? ` - "${m.note}"` : ''}` : `${d}: no entry`;
  }).join(', ');

  const loggedByDate = new Map(phoneLogs.map(log => [log.date, log]));
  const phoneLines = last7.map(d => {
    const log = loggedByDate.get(d);
    return log ? `${d}: ${log.totalMinutes}min` : `${d}: not logged`;
  }).join(', ');

  return `USER DATA CONTEXT (today: ${today}):

TODAY'S INTENTION: ${todayFocus || 'Not set'}

ACTIVE HABITS (${activeHabits.length} total):
${habitLines || '  No active habits'}

TASKS FOR TODAY: ${completedToday} done, ${todayTasks.length - completedToday} still open
${todoLines || '  Nothing scheduled for today'}
UPCOMING (not today): ${later.length === 0 ? 'none' : later.slice(0, 8).map(t => `${t.title} due ${t.dueDate} (${t.category})`).join('; ')}

MOOD (last 7 days): ${moodLines || 'No mood data'}

PHONE USAGE (last 7 days): ${phoneLines} (goal: ${phoneGoalMinutes}min/day)`;
}

const COACH_SYSTEM = `You are a supportive, insightful personal coach for a daily habit and productivity app.
You have access to the user's real data from the past week. Be specific, warm, and actionable.
Keep responses concise (2-4 paragraphs max). Use their actual data — mention habit names, streaks, and patterns.
Focus on encouragement and practical next steps. Don't be preachy.`;

export async function generateDailyBrief(context: string, apiKey: string): Promise<string> {
  return callAI([
    { role: 'system', content: COACH_SYSTEM },
    {
      role: 'user', content: `${context}

Generate a personalized morning brief. Include:
1. A warm opening referencing their recent performance
2. 1-2 specific observations about their habit patterns (use actual names/numbers)
3. One concrete suggestion for today
4. A motivating close

Keep it under 200 words. Speak directly to "you".`,
    },
  ], apiKey);
}

export async function generateWeeklyReview(context: string, apiKey: string): Promise<string> {
  return callAI([
    { role: 'system', content: COACH_SYSTEM },
    {
      role: 'user', content: `${context}

Generate a weekly review summary. Include:
1. Overall week assessment with a headline
2. Top 2-3 highlights (specific habits/tasks with numbers)
3. 1-2 areas that need attention
4. One focus recommendation for next week

Keep it under 250 words. Be honest but encouraging.`,
    },
  ], apiKey);
}

export async function generateHabitSuggestions(context: string, apiKey: string): Promise<string> {
  return callAI([
    { role: 'system', content: COACH_SYSTEM },
    {
      role: 'user', content: `${context}

Based on the user's current habits and patterns, suggest 3 new habits they should consider adding.
For each suggestion:
- Name the habit specifically
- Explain why it fits their existing patterns
- Suggest a simple starting version (low friction)

Also identify 1 existing habit they should double down on based on their best performance.
Keep it under 200 words.`,
    },
  ], apiKey);
}

export async function generateStreakRecovery(
  habitName: string,
  daysMissed: number,
  context: string,
  apiKey: string
): Promise<string> {
  return callAI([
    { role: 'system', content: COACH_SYSTEM },
    {
      role: 'user', content: `${context}

The user has missed "${habitName}" for ${daysMissed} day(s) and broken their streak.
Generate a specific 3-day recovery plan. Include:
1. Why streaks break (normalize it briefly)
2. A concrete day-by-day plan for the next 3 days (small, achievable steps)
3. One habit-stacking tip (attach it to something they're already doing)

Keep it under 150 words. Be specific about "${habitName}".`,
    },
  ], apiKey);
}

export async function chatWithCoach(
  userMessage: string,
  history: ChatMessage[],
  context: string,
  apiKey: string
): Promise<string> {
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: `${COACH_SYSTEM}\n\n${context}` },
    ...history.slice(-10).map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ];
  return callAI(messages, apiKey);
}
