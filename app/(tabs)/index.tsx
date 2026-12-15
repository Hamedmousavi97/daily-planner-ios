import React, { useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl,
  ActivityIndicator, Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format, getDayOfYear } from 'date-fns';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import axios from 'axios';

import { Colors, dayPartColor } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { ScoreRing } from '../../components/ui/ScoreRing';
import { ScreenBackdrop } from '../../components/ui/ScreenBackdrop';
import { GlassCard } from '../../components/ui/GlassCard';
import { HabitItem } from '../../components/habits/HabitItem';
import { TodoItem } from '../../components/todos/TodoItem';
import { SwipeableRow } from '../../components/ui/SwipeableRow';
import { useHabitsStore } from '../../store/habitsStore';
import { useTodosStore } from '../../store/todosStore';
import { usePhoneUsageStore } from '../../store/phoneUsageStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useMoodStore } from '../../store/moodStore';
import { useAIStore } from '../../store/aiStore';
import { MoodLevel, WeatherData, NewsArticle } from '../../types';
import { todayKey } from '../../domain/dates';
import { isHabitDoneOnDate } from '../../domain/habits';
import { scoreDay } from '../../domain/scoring';

const WEATHER_ICONS: Record<string, string> = {
  '01d': '☀️', '01n': '🌙', '02d': '⛅', '02n': '🌙',
  '03d': '☁️', '03n': '☁️', '04d': '☁️', '04n': '☁️',
  '09d': '🌧️', '09n': '🌧️', '10d': '🌦️', '10n': '🌧️',
  '11d': '⛈️', '11n': '⛈️', '13d': '❄️', '13n': '❄️',
  '50d': '🌫️', '50n': '🌫️',
};

const MOOD_COLORS: Record<MoodLevel, string> = {
  1: Colors.bad,
  2: Colors.gold,
  3: '#D9D3C7',
  4: Colors.sky,
  5: Colors.good,
};
const MOOD_LABELS: Record<MoodLevel, string> = { 1: 'Rough', 2: 'Meh', 3: 'Okay', 4: 'Good', 5: 'Great' };

const DAILY_QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "The future depends on what you do today.", author: "Mahatma Gandhi" },
  { text: "Hard work beats talent when talent doesn't work hard.", author: "Tim Notke" },
  { text: "In the middle of every difficulty lies opportunity.", author: "Albert Einstein" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Great things never come from comfort zones.", author: "Unknown" },
  { text: "Success doesn't just find you. You have to go out and get it.", author: "Unknown" },
  { text: "Don't stop when you're tired. Stop when you're done.", author: "Unknown" },
  { text: "Wake up with determination. Go to bed with satisfaction.", author: "Unknown" },
  { text: "It's going to be hard, but hard is not impossible.", author: "Unknown" },
  { text: "Don't wait for opportunity. Create it.", author: "Unknown" },
  { text: "Sometimes later becomes never. Do it now.", author: "Unknown" },
  { text: "Stay focused and never give up.", author: "Unknown" },
  { text: "Happiness is a direction, not a place.", author: "Sydney J. Harris" },
  { text: "Discipline is doing what needs to be done, even when you don't want to.", author: "Unknown" },
  { text: "Small daily improvements lead to stunning results.", author: "Robin Sharma" },
  { text: "Make each day your masterpiece.", author: "John Wooden" },
  { text: "Strive for progress, not perfection.", author: "Unknown" },
  { text: "A year from now you may wish you had started today.", author: "Karen Lamb" },
  { text: "Your limitation—it's only your imagination.", author: "Unknown" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" },
  { text: "Little things make big days.", author: "Unknown" },
  { text: "Great things take time.", author: "Unknown" },
  { text: "The only bad workout is the one that didn't happen.", author: "Unknown" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Do one thing every day that scares you.", author: "Eleanor Roosevelt" },
];

function getDailyQuote() {
  return DAILY_QUOTES[getDayOfYear(new Date()) % DAILY_QUOTES.length];
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}

function formatNewsTime(iso: string): string {
  try {
    const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return format(new Date(iso), 'MMM d');
  } catch { return ''; }
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const today = todayKey();

  const { habits, hydrate: hydrateHabits, toggleCompletion } = useHabitsStore();
  const { todos, hydrate: hydrateTodos, getTodayTodos, toggleTodo } = useTodosStore();
  const { hydrate: hydrateUsage, getTodayLog } = usePhoneUsageStore();
  const { settings, hydrate: hydrateSettings, updateSettings } = useSettingsStore();
  const { getTodayMood, logMood, hydrate: hydrateMood } = useMoodStore();
  const { dailyBrief, hydrate: hydrateAI } = useAIStore();

  const [refreshing, setRefreshing] = React.useState(false);
  const [weather, setWeather] = React.useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = React.useState(false);
  const [news, setNews] = React.useState<NewsArticle[]>([]);
  const [newsLoading, setNewsLoading] = React.useState(false);

  useEffect(() => {
    hydrateHabits();
    hydrateTodos();
    hydrateUsage();
    hydrateSettings();
    hydrateMood();
    hydrateAI();
  }, []);

  useEffect(() => {
    if (settings.weatherApiKey) fetchWeather();
    if (settings.newsApiKey) fetchNews();
  }, [settings.weatherApiKey, settings.newsApiKey]);

  const fetchWeather = useCallback(async () => {
    if (!settings.weatherApiKey) return;
    setWeatherLoading(true);
    try {
      let lat = settings.weatherLocationLat;
      let lon = settings.weatherLocationLon;
      if (!lat || !lon) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          lat = loc.coords.latitude;
          lon = loc.coords.longitude;
          updateSettings({ weatherLocationLat: lat, weatherLocationLon: lon });
        }
      }
      if (!lat || !lon) return;
      const res = await axios.get(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${settings.weatherApiKey}&units=metric`
      );
      const d = res.data;
      setWeather({
        city: d.name, temp: Math.round(d.main.temp), feelsLike: Math.round(d.main.feels_like),
        description: d.weather[0].description, humidity: d.main.humidity,
        windSpeed: Math.round(d.wind.speed), icon: d.weather[0].icon,
        high: Math.round(d.main.temp_max), low: Math.round(d.main.temp_min),
        sunrise: d.sys.sunrise, sunset: d.sys.sunset,
      });
    } catch { /* silently fail on home */ }
    finally { setWeatherLoading(false); }
  }, [settings.weatherApiKey, settings.weatherLocationLat, settings.weatherLocationLon]);

  const fetchNews = useCallback(async () => {
    if (!settings.newsApiKey) return;
    setNewsLoading(true);
    try {
      const cat = settings.newsCategories[0] || 'general';
      const res = await axios.get(
        `https://newsapi.org/v2/top-headlines?category=${cat}&language=en&pageSize=5&apiKey=${settings.newsApiKey}`
      );
      const articles: NewsArticle[] = (res.data.articles || [])
        .filter((a: any) => a.title && a.title !== '[Removed]')
        .slice(0, 3)
        .map((a: any, i: number) => ({
          id: `home_${i}_${a.publishedAt}`, title: a.title,
          description: a.description || '', url: a.url,
          source: a.source?.name || 'Unknown', publishedAt: a.publishedAt,
          category: cat,
        }));
      setNews(articles);
    } catch { /* silently fail */ }
    finally { setNewsLoading(false); }
  }, [settings.newsApiKey, settings.newsCategories]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([hydrateHabits(), hydrateTodos(), hydrateUsage(), fetchWeather(), fetchNews()]);
    setRefreshing(false);
  };

  const phoneLog = getTodayLog();
  const day = scoreDay({
    habits,
    todos,
    phoneLog,
    goalMinutes: settings.phoneUsageGoalMinutes,
    date: today,
  });
  const totalScore = day.total ?? 0;

  const activeHabits = habits
    .filter(h => h.isActive)
    .slice()
    .sort((a, b) => Number(isHabitDoneOnDate(a, today)) - Number(isHabitDoneOnDate(b, today)))
    .slice(0, 4);
  const allTodayTodos = getTodayTodos();
  const todayTodos = allTodayTodos.slice(0, 4);
  const todayMood = getTodayMood();
  const todayFocus = settings.todayFocusDate === today ? settings.todayFocus : '';
  const quote = getDailyQuote();
  const greeting = getGreeting();
  const openHabits = habits.filter(h => h.isActive && !isHabitDoneOnDate(h, today)).length;
  const openTasks = allTodayTodos.filter(t =>
    t.type === 'daily' ? !t.completedDates.includes(today) : !t.completed
  ).length;
  const lede = openHabits + openTasks === 0
    ? 'You are clear for today.'
    : `${openHabits} habit${openHabits === 1 ? '' : 's'} and ${openTasks} task${openTasks === 1 ? '' : 's'} still open`;
  const briefIsToday = dailyBrief?.date === today;
  const nextHabit = habits.find(h => h.isActive && h.type === 'good' && !isHabitDoneOnDate(h, today));
  const nextTask = allTodayTodos.find(t =>
    t.type === 'daily' ? !t.completedDates.includes(today) : !t.completed
  );
  const nextIsSimpleHabit = !!nextHabit && nextHabit.completionMode !== 'count' && nextHabit.children.length === 0;

  return (
    <View style={styles.container}>
      <ScreenBackdrop />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <View style={[styles.dayMark, { backgroundColor: dayPartColor() }]} />
            <Text style={styles.kicker}>{format(new Date(), 'EEEE').toUpperCase()} · {greeting.toUpperCase()}</Text>
            <Text style={styles.date}>{format(new Date(), 'MMMM d')}</Text>
            <Text style={styles.lede}>{lede}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push('/settings')} style={styles.settingsBtn}>
            <Ionicons name="options-outline" size={20} color={Colors.text} />
          </TouchableOpacity>
        </View>

        {nextHabit || nextTask ? (
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              if (nextIsSimpleHabit && nextHabit) toggleCompletion(nextHabit.id, today);
              else if (nextHabit) router.push('/(tabs)/habits');
              else if (nextTask) toggleTodo(nextTask.id);
            }}
          >
            <View style={styles.nextCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.nextKicker}>Do this next</Text>
                <Text style={styles.nextTitle} numberOfLines={2}>
                  {nextHabit ? nextHabit.name : nextTask?.title}
                </Text>
                <Text style={styles.nextMeta}>
                  {nextHabit
                    ? `Habit${nextIsSimpleHabit ? '' : ' · open to log'}`
                    : 'Task'}
                </Text>
              </View>
              <View style={styles.nextCheck}>
                <Ionicons
                  name={nextHabit && !nextIsSimpleHabit ? 'arrow-forward' : 'checkmark'}
                  size={22}
                  color={Colors.textInverse}
                />
              </View>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={styles.clearCard}>
            <Text style={styles.clearTitle}>Today is clear</Text>
            <Text style={styles.clearMeta}>Habits and tasks are done. The rest of the day is yours.</Text>
          </View>
        )}

        {/* Today's Focus */}
        {todayFocus ? (
          <TouchableOpacity onPress={() => router.push('/(tabs)/briefing')} activeOpacity={0.85}>
            <View style={styles.focusCard}>
              <Ionicons name="flag-outline" size={14} color={Colors.purple} />
              <View style={{ flex: 1 }}>
                <Text style={styles.focusLabel}>Today's Focus</Text>
                <Text style={styles.focusText} numberOfLines={2}>{todayFocus}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={Colors.purple} />
            </View>
          </TouchableOpacity>
        ) : null}

        {/* AI Brief Banner */}
        {briefIsToday && dailyBrief && (
          <TouchableOpacity onPress={() => router.push('/(tabs)/coach')} activeOpacity={0.85}>
            <View style={styles.briefBanner}>
              <View style={styles.briefMark} />
              <Text style={styles.briefBannerText} numberOfLines={2}>{dailyBrief.content.split('\n')[0]}</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.purple} />
            </View>
          </TouchableOpacity>
        )}

        {/* Today's Habits */}
        <SectionHeader title="Habits" onSeeAll={() => router.push('/(tabs)/habits')} count={habits.filter(h => h.isActive).length} />
        {activeHabits.length > 0 ? (
          activeHabits.map(h => {
            const canComplete = h.type === 'good' && h.completionMode !== 'count' && h.children.length === 0 && !isHabitDoneOnDate(h, today);
            return (
              <SwipeableRow key={h.id} onComplete={canComplete ? () => toggleCompletion(h.id, today) : undefined}>
                <HabitItem habit={h} />
              </SwipeableRow>
            );
          })
        ) : (
          <EmptyState icon="leaf-outline" message="No habits yet. Add your first one." onAction={() => router.push('/(tabs)/habits')} actionLabel="Add a habit" />
        )}

        {/* Today's Tasks */}
        <SectionHeader title="Tasks" onSeeAll={() => router.push('/(tabs)/todos')} count={allTodayTodos.length} />
        {todayTodos.length > 0 ? (
          todayTodos.map(t => {
            const isDone = t.type === 'daily' ? t.completedDates.includes(today) : t.completed;
            return (
              <SwipeableRow key={t.id} onComplete={!isDone ? () => toggleTodo(t.id) : undefined}>
                <TodoItem todo={t} />
              </SwipeableRow>
            );
          })
        ) : (
          <EmptyState icon="list-outline" message="Nothing due today." onAction={() => router.push('/(tabs)/todos')} actionLabel="Add a task" />
        )}

        {/* Score Ring */}
        <GlassCard style={styles.scoreCard} noPadding>
          <View style={styles.scoreGradient}>
            <ScoreRing score={totalScore} size={120} label="Today" />
            <View style={styles.scoreBreakdown}>
              <ScoreItem label="Habits" score={day.habits.included ? day.habits.earned : null} max={day.habits.max} color={Colors.good} />
              <ScoreItem label="Tasks" score={day.tasks.included ? day.tasks.earned : null} max={day.tasks.max} color={Colors.sky} />
              <ScoreItem label="Screen" score={day.screen.included ? day.screen.earned : null} max={day.screen.max} color={Colors.purple} />
            </View>
          </View>
        </GlassCard>

        {/* Mood Tracker */}
        <GlassCard style={styles.moodCard}>
          <View style={styles.moodHeader}>
            <Text style={styles.moodTitle}>How is the day?</Text>
            {todayMood && <Text style={[styles.moodCurrent, { color: MOOD_COLORS[todayMood.mood] }]}>{MOOD_LABELS[todayMood.mood]}</Text>}
          </View>
          <View style={styles.moodRow}>
            {([1, 2, 3, 4, 5] as MoodLevel[]).map(level => {
              const selected = todayMood?.mood === level;
              return (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.moodBtn,
                    selected && { backgroundColor: MOOD_COLORS[level], borderColor: MOOD_COLORS[level] },
                  ]}
                  onPress={() => logMood(level)}
                >
                  <Text style={[styles.moodLabel, selected && { color: Colors.textInverse }]}>
                    {MOOD_LABELS[level]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </GlassCard>

        {/* Quick Stats */}
        <View style={styles.statsRow}>
          <StatCard label="Longest run" value={`${Math.max(0, ...habits.map(h => h.longestStreak || 0))}d`} color={Colors.gold} />
          <StatCard label="Habits" value={`${habits.filter(h => h.isActive && isHabitDoneOnDate(h, today)).length}/${habits.filter(h => h.isActive).length}`} color={Colors.good} />
          <StatCard label="Screen" value={phoneLog ? `${phoneLog.totalMinutes}m` : '—'} color={Colors.purple} />
        </View>

        {/* ─── Daily Briefing Section ─── */}
        <View style={styles.sectionDivider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerLabel}>Daily Briefing</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Compact Weather */}
        {settings.weatherApiKey && (
          <TouchableOpacity onPress={() => router.push('/(tabs)/briefing')} activeOpacity={0.85}>
            {weatherLoading ? (
              <GlassCard style={styles.weatherCompact}>
                <ActivityIndicator color={Colors.accent} size="small" />
                <Text style={styles.weatherLoadingText}>Loading weather...</Text>
              </GlassCard>
            ) : weather ? (
              <GlassCard style={styles.weatherCompact} noPadding>
                <View style={styles.weatherCompactInner}>
                  <Text style={styles.weatherCompactIcon}>{WEATHER_ICONS[weather.icon] || '🌤️'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.weatherCompactTemp}>{weather.temp}°C <Text style={styles.weatherCompactCity}>{weather.city}</Text></Text>
                    <Text style={styles.weatherCompactDesc}>{weather.description} · ↑{weather.high}° ↓{weather.low}°</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={Colors.accent} />
                </View>
              </GlassCard>
            ) : null}
          </TouchableOpacity>
        )}

        {/* Quote of the Day */}
        <View style={styles.quoteCard}>
          <Text style={styles.quoteText}>{quote.text}</Text>
          <Text style={styles.quoteAuthor}>{quote.author}</Text>
        </View>

        {/* News Headlines */}
        {settings.newsApiKey && (
          <>
            <View style={styles.newsHeader}>
              <Text style={styles.sectionTitle}>Top Headlines</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/briefing')}>
                <Text style={styles.seeAll}>See all →</Text>
              </TouchableOpacity>
            </View>
            {newsLoading ? (
              <ActivityIndicator color={Colors.accent} style={{ padding: 16 }} />
            ) : news.map(article => (
              <TouchableOpacity
                key={article.id}
                style={styles.newsCard}
                onPress={() => Linking.openURL(article.url).catch(() => {})}
                activeOpacity={0.8}
              >
                <View style={styles.newsCardTop}>
                  <Text style={styles.newsSource}>{article.source}</Text>
                  <Text style={styles.newsTime}>{formatNewsTime(article.publishedAt)}</Text>
                </View>
                <Text style={styles.newsTitle} numberOfLines={2}>{article.title}</Text>
              </TouchableOpacity>
            ))}
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

function SectionHeader({ title, onSeeAll, count }: { title: string; onSeeAll: () => void; count: number }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <TouchableOpacity onPress={onSeeAll} style={styles.seeAllBtn}>
        <Text style={styles.seeAll}>See all</Text>
        {count > 0 && (
          <View style={styles.seeAllBadge}>
            <Text style={styles.seeAllBadgeText}>{count}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
}

function ScoreItem({ label, score, max, color }: { label: string; score: number | null; max: number; color: string }) {
  const ratio = score === null || max === 0 ? 0 : Math.max(0, Math.min(1, score / max));
  return (
    <View style={styles.scoreItem}>
      <View style={styles.scoreItemHead}>
        <Text style={styles.scoreItemLabel}>{label}</Text>
        <Text style={[styles.scoreItemValue, { color }]}>{score === null ? '—' : `${score}`}</Text>
      </View>
      <View style={styles.meter}>
        <View style={[styles.meterFill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <GlassCard style={styles.statCard} noPadding>
      <View style={styles.statContent}>
        <View style={[styles.statMark, { backgroundColor: color }]} />
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </GlassCard>
  );
}

function EmptyState({ icon, message, onAction, actionLabel }: { icon: any; message: string; onAction: () => void; actionLabel: string }) {
  return (
    <GlassCard style={styles.emptyCard}>
      <Ionicons name={icon} size={32} color={Colors.textMuted} />
      <Text style={styles.emptyText}>{message}</Text>
      <TouchableOpacity style={styles.emptyAction} onPress={onAction}>
        <Text style={styles.emptyActionText}>{actionLabel}</Text>
      </TouchableOpacity>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: Theme.spacing.md },

  // Header
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Theme.spacing.lg },
  dayMark: { width: 28, height: 4, borderRadius: 2, marginBottom: 10 },
  kicker: {
    fontSize: 11, fontFamily: Theme.fontFamily.bodyBold, color: Colors.textSecondary,
    letterSpacing: 1.4, marginBottom: 4,
  },
  date: { fontSize: 36, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -1 },
  lede: { fontSize: Theme.font.sm, fontFamily: Theme.fontFamily.body, color: Colors.textSecondary, marginTop: 6 },
  settingsBtn: {
    width: 40, height: 40, borderRadius: Theme.radius.full, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.cardBorder,
    backgroundColor: Colors.card,
  },

  nextCard: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    backgroundColor: Colors.cardStrong, borderRadius: Theme.radius.xl,
    padding: Theme.spacing.lg, marginBottom: Theme.spacing.md,
    borderWidth: 1, borderColor: Colors.accent + '55',
  },
  nextKicker: {
    fontSize: 11, fontFamily: Theme.fontFamily.bodyBold, color: Colors.accent,
    letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 6,
  },
  nextTitle: { fontSize: 26, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -0.6 },
  nextMeta: { fontSize: Theme.font.sm, fontFamily: Theme.fontFamily.body, color: Colors.textSecondary, marginTop: 6 },
  nextCheck: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  clearCard: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.xl, padding: Theme.spacing.lg,
    marginBottom: Theme.spacing.md, borderWidth: 1, borderColor: Colors.good + '55',
  },
  clearTitle: { fontSize: 26, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -0.6 },
  clearMeta: { fontSize: Theme.font.sm, fontFamily: Theme.fontFamily.body, color: Colors.textSecondary, marginTop: 6 },

  // Focus
  focusCard: {
    borderRadius: Theme.radius.lg, padding: Theme.spacing.md, marginBottom: Theme.spacing.sm,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
    borderLeftWidth: 3, borderLeftColor: Colors.purple,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  focusLabel: { fontSize: 10, fontWeight: '700', color: Colors.purple, textTransform: 'uppercase', letterSpacing: 0.5 },
  focusText: { fontSize: Theme.font.sm, color: Colors.text, marginTop: 2 },

  // AI Brief Banner
  briefBanner: {
    borderRadius: Theme.radius.md, padding: Theme.spacing.sm, paddingHorizontal: Theme.spacing.md,
    marginBottom: Theme.spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  briefMark: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.purple },
  briefBannerText: { flex: 1, fontSize: Theme.font.sm, color: Colors.text, lineHeight: 18 },

  // Score
  scoreCard: { overflow: 'hidden', marginBottom: Theme.spacing.md },
  scoreGradient: { padding: Theme.spacing.lg, flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.lg },
  scoreBreakdown: { flex: 1, gap: 12 },
  scoreItem: { gap: 6 },
  scoreItemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  scoreItemValue: { fontSize: Theme.font.sm, fontFamily: Theme.fontFamily.bodyBold },
  scoreItemLabel: { fontSize: 11, fontFamily: Theme.fontFamily.bodySemi, color: Colors.textMuted, letterSpacing: 0.4 },
  meter: { height: 4, borderRadius: 2, backgroundColor: Colors.track, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 2 },

  // Mood
  moodCard: { marginBottom: Theme.spacing.md, gap: Theme.spacing.sm },
  moodHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  moodTitle: { fontSize: 11, fontFamily: Theme.fontFamily.bodyBold, color: Colors.textSecondary, letterSpacing: 1.1, textTransform: 'uppercase' },
  moodCurrent: { fontSize: Theme.font.sm, fontFamily: Theme.fontFamily.bodySemi },
  moodRow: { flexDirection: 'row', gap: 6 },
  moodBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: Theme.radius.full,
    backgroundColor: Colors.track, borderWidth: 1, borderColor: 'transparent',
  },
  moodLabel: { fontSize: 11, fontFamily: Theme.fontFamily.bodyBold, color: Colors.textSecondary },

  // Stats
  statsRow: { flexDirection: 'row', gap: Theme.spacing.sm, marginBottom: Theme.spacing.lg },
  statCard: { flex: 1 },
  statContent: { padding: Theme.spacing.md, alignItems: 'flex-start', gap: 6 },
  statMark: { width: 18, height: 3, borderRadius: 2 },
  statValue: { fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.display, color: Colors.text },
  statLabel: { fontSize: 11, fontFamily: Theme.fontFamily.bodySemi, color: Colors.textMuted, letterSpacing: 0.3 },

  // Section
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Theme.spacing.sm, marginTop: Theme.spacing.lg },
  sectionTitle: {
    fontSize: 12, fontFamily: Theme.fontFamily.bodyBold, color: Colors.textSecondary,
    letterSpacing: 1.2, textTransform: 'uppercase',
  },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  seeAll: { fontSize: Theme.font.sm, color: Colors.accent, fontWeight: '600' },
  seeAllBadge: {
    backgroundColor: Colors.accentGlow, borderRadius: Theme.radius.full,
    minWidth: 20, paddingHorizontal: 6, paddingVertical: 1, alignItems: 'center',
  },
  seeAllBadgeText: { fontSize: 10, color: Colors.accent, fontWeight: '700' },

  // Empty
  emptyCard: { alignItems: 'center', gap: Theme.spacing.sm, paddingVertical: Theme.spacing.lg },
  emptyText: { fontSize: Theme.font.sm, color: Colors.textSecondary, textAlign: 'center' },
  emptyAction: { backgroundColor: Colors.accentGlow, borderRadius: Theme.radius.full, paddingHorizontal: Theme.spacing.md, paddingVertical: Theme.spacing.sm },
  emptyActionText: { fontSize: Theme.font.sm, color: Colors.accent, fontWeight: '600' },

  // Divider
  sectionDivider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: Theme.spacing.lg },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.cardBorder },
  dividerLabel: { fontSize: Theme.font.xs, fontWeight: '700', color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 1 },

  // Weather compact
  weatherCompact: { marginBottom: Theme.spacing.sm, overflow: 'hidden' },
  weatherCompactInner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Theme.spacing.md },
  weatherCompactIcon: { fontSize: 36 },
  weatherCompactTemp: { fontSize: Theme.font.lg, fontWeight: '700', color: Colors.text },
  weatherCompactCity: { fontSize: Theme.font.md, fontWeight: '400', color: Colors.textSecondary },
  weatherCompactDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, textTransform: 'capitalize' },
  weatherLoadingText: { fontSize: Theme.font.sm, color: Colors.textMuted },

  // Quote
  quoteCard: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.lg, padding: Theme.spacing.md,
    borderWidth: 1, borderColor: Colors.cardBorder, borderLeftWidth: 3, borderLeftColor: Colors.gold,
    marginBottom: Theme.spacing.md, gap: 8,
  },
  quoteText: { fontSize: Theme.font.lg, fontFamily: Theme.fontFamily.displayItalic, color: Colors.text, lineHeight: 26 },
  quoteAuthor: { fontSize: 11, fontFamily: Theme.fontFamily.bodyBold, color: Colors.gold, letterSpacing: 0.6 },

  // News
  newsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Theme.spacing.sm },
  newsCard: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, padding: Theme.spacing.md, marginBottom: Theme.spacing.sm,
  },
  newsCardTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  newsSource: { fontSize: Theme.font.xs, color: Colors.accent, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  newsTime: { fontSize: Theme.font.xs, color: Colors.textMuted },
  newsTitle: { fontSize: Theme.font.sm, fontWeight: '600', color: Colors.text, lineHeight: 20 },
});
