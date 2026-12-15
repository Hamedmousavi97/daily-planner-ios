import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  Linking, RefreshControl, ActivityIndicator, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import axios from 'axios';
import { format, getDayOfYear } from 'date-fns';

import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { GlassCard } from '../../components/ui/GlassCard';
import { ScreenBackdrop } from '../../components/ui/ScreenBackdrop';
import { useSettingsStore } from '../../store/settingsStore';
import { useHabitsStore } from '../../store/habitsStore';
import { useTodosStore } from '../../store/todosStore';
import { WeatherData, WeatherForecastDay, NewsArticle } from '../../types';
import { isHabitDoneOnDate } from '../../domain/habits';
import { todayKey } from '../../domain/dates';

const WEATHER_ICONS: Record<string, string> = {
  '01d': '☀️', '01n': '🌙', '02d': '⛅', '02n': '🌙',
  '03d': '☁️', '03n': '☁️', '04d': '☁️', '04n': '☁️',
  '09d': '🌧️', '09n': '🌧️', '10d': '🌦️', '10n': '🌧️',
  '11d': '⛈️', '11n': '⛈️', '13d': '❄️', '13n': '❄️',
  '50d': '🌫️', '50n': '🌫️',
};

const ALL_NEWS_CATEGORIES = ['general', 'technology', 'health', 'science', 'business', 'sports', 'entertainment'];

const DAILY_QUOTES = [
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
  { text: "The future depends on what you do today.", author: "Mahatma Gandhi" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Hard work beats talent when talent doesn't work hard.", author: "Tim Notke" },
  { text: "In the middle of every difficulty lies opportunity.", author: "Albert Einstein" },
  { text: "Your limitation—it's only your imagination.", author: "Unknown" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Great things never come from comfort zones.", author: "Unknown" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" },
  { text: "Success doesn't just find you. You have to go out and get it.", author: "Unknown" },
  { text: "The harder you work for something, the greater you'll feel when you achieve it.", author: "Unknown" },
  { text: "Don't stop when you're tired. Stop when you're done.", author: "Unknown" },
  { text: "Wake up with determination. Go to bed with satisfaction.", author: "Unknown" },
  { text: "Little things make big days.", author: "Unknown" },
  { text: "It's going to be hard, but hard is not impossible.", author: "Unknown" },
  { text: "Don't wait for opportunity. Create it.", author: "Unknown" },
  { text: "Sometimes later becomes never. Do it now.", author: "Unknown" },
  { text: "Great things take time.", author: "Unknown" },
  { text: "Stay focused and never give up.", author: "Unknown" },
  { text: "Happiness is a direction, not a place.", author: "Sydney J. Harris" },
  { text: "Discipline is doing what needs to be done, even when you don't want to.", author: "Unknown" },
  { text: "Small daily improvements lead to stunning results.", author: "Robin Sharma" },
  { text: "Make each day your masterpiece.", author: "John Wooden" },
  { text: "The only bad workout is the one that didn't happen.", author: "Unknown" },
  { text: "Strive for progress, not perfection.", author: "Unknown" },
  { text: "A year from now you may wish you had started today.", author: "Karen Lamb" },
];

function getDailyQuote() {
  const idx = getDayOfYear(new Date()) % DAILY_QUOTES.length;
  return DAILY_QUOTES[idx];
}

function formatTime(unix: number): string {
  return format(new Date(unix * 1000), 'h:mm a');
}

function formatNewsTime(iso: string): string {
  try {
    const d = new Date(iso);
    const diff = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return format(d, 'MMM d');
  } catch {
    return '';
  }
}

export default function BriefingScreen() {
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useSettingsStore();
  const { habits } = useHabitsStore();
  const { getTodayTodos } = useTodosStore();

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [forecast, setForecast] = useState<WeatherForecastDay[]>([]);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [newsLoading, setNewsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeNewsCategory, setActiveNewsCategory] = useState<string>(
    settings.newsCategories[0] || 'general'
  );
  const [newsCache, setNewsCache] = useState<Record<string, NewsArticle[]>>({});
  const [editingFocus, setEditingFocus] = useState(false);
  const [focusInput, setFocusInput] = useState('');
  const focusRef = useRef<TextInput>(null);

  const today = todayKey();
  const todayFocus = settings.todayFocusDate === today ? settings.todayFocus : '';
  const quote = getDailyQuote();

  // Habits at-a-glance
  const activeHabits = habits.filter(h => h.isActive);
  const doneHabitsToday = activeHabits.filter(h => isHabitDoneOnDate(h, today)).length;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);

  // Todos at-a-glance
  const todayTodos = getTodayTodos();
  const doneTodosToday = todayTodos.filter(t =>
    t.type === 'daily' ? t.completedDates.includes(today) : t.completed
  ).length;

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

      const [currentRes, forecastRes] = await Promise.all([
        axios.get(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${settings.weatherApiKey}&units=metric`),
        axios.get(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${settings.weatherApiKey}&units=metric`),
      ]);

      const d = currentRes.data;
      setWeather({
        city: d.name,
        temp: Math.round(d.main.temp),
        feelsLike: Math.round(d.main.feels_like),
        description: d.weather[0].description,
        humidity: d.main.humidity,
        windSpeed: Math.round(d.wind.speed),
        icon: d.weather[0].icon,
        high: Math.round(d.main.temp_max),
        low: Math.round(d.main.temp_min),
        sunrise: d.sys.sunrise,
        sunset: d.sys.sunset,
        pressure: d.main.pressure,
        visibility: d.visibility,
      });

      // Build 5-day forecast from 3-hour intervals
      const byDay: Record<string, any[]> = {};
      for (const item of forecastRes.data.list) {
        const dayKey = item.dt_txt.split(' ')[0];
        if (!byDay[dayKey]) byDay[dayKey] = [];
        byDay[dayKey].push(item);
      }
      const todayKey = format(new Date(), 'yyyy-MM-dd');
      const days: WeatherForecastDay[] = Object.entries(byDay)
        .filter(([k]) => k > todayKey)
        .slice(0, 5)
        .map(([k, items]) => {
          const noon = items.find(i => i.dt_txt.includes('12:00')) || items[Math.floor(items.length / 2)];
          const temps = items.map((i: any) => i.main.temp);
          return {
            date: k,
            dayLabel: format(new Date(k), 'EEE'),
            high: Math.round(Math.max(...temps)),
            low: Math.round(Math.min(...temps)),
            icon: noon.weather[0].icon,
            description: noon.weather[0].description,
          };
        });
      setForecast(days);
    } catch {
      setError('Weather fetch failed. Check your API key in Settings.');
    } finally {
      setWeatherLoading(false);
    }
  }, [settings.weatherApiKey, settings.weatherLocationLat, settings.weatherLocationLon]);

  const fetchNews = useCallback(async (category: string, force = false) => {
    if (!settings.newsApiKey) return;
    if (!force && newsCache[category]?.length) return;
    setNewsLoading(true);
    try {
      const res = await axios.get(
        `https://newsapi.org/v2/top-headlines?category=${category}&language=en&pageSize=20&apiKey=${settings.newsApiKey}`
      );
      const articles: NewsArticle[] = (res.data.articles || [])
        .filter((a: any) => a.title && a.title !== '[Removed]')
        .map((a: any, i: number) => ({
          id: `${category}_${i}_${a.publishedAt}`,
          title: a.title,
          description: a.description || '',
          url: a.url,
          source: a.source?.name || 'Unknown',
          publishedAt: a.publishedAt,
          imageUrl: a.urlToImage,
          category,
        }));
      setNewsCache(prev => ({ ...prev, [category]: articles }));
    } catch {
      setError('News fetch failed. Check your API key in Settings.');
    } finally {
      setNewsLoading(false);
    }
  }, [settings.newsApiKey, newsCache]);

  useEffect(() => {
    fetchWeather();
    fetchNews(activeNewsCategory);
  }, []);

  const switchCategory = (cat: string) => {
    setActiveNewsCategory(cat);
    fetchNews(cat);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    setError(null);
    setNewsCache({});
    await Promise.all([fetchWeather(), fetchNews(activeNewsCategory, true)]);
    setRefreshing(false);
  };

  const saveFocus = () => {
    updateSettings({ todayFocus: focusInput.trim(), todayFocusDate: today });
    setEditingFocus(false);
  };

  const startEditFocus = () => {
    setFocusInput(todayFocus);
    setEditingFocus(true);
    setTimeout(() => focusRef.current?.focus(), 100);
  };

  const currentNews = newsCache[activeNewsCategory] || [];

  return (
    <View style={styles.container}>
      <ScreenBackdrop />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Daily Briefing</Text>
        <Text style={styles.date}>{format(new Date(), 'EEEE, MMMM d, yyyy')}</Text>

        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={16} color={Colors.gold} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => setError(null)}>
              <Ionicons name="close" size={16} color={Colors.gold} />
            </TouchableOpacity>
          </View>
        )}

        {/* Daily Intention */}
        <TouchableOpacity onPress={startEditFocus} activeOpacity={0.85}>
          <View style={styles.intentionCard}>
            <View style={styles.intentionHeader}>
              <Ionicons name="flag-outline" size={16} color={Colors.purple} />
              <Text style={styles.intentionLabel}>Today's Intention</Text>
              <Ionicons name="pencil-outline" size={14} color={Colors.purple} />
            </View>
            {editingFocus ? (
              <TextInput
                ref={focusRef}
                style={styles.intentionInput}
                value={focusInput}
                onChangeText={setFocusInput}
                placeholder="What's your focus today?"
                placeholderTextColor="rgba(185,139,196,0.5)"
                onBlur={saveFocus}
                onSubmitEditing={saveFocus}
                returnKeyType="done"
                multiline
              />
            ) : (
              <Text style={[styles.intentionText, !todayFocus && styles.intentionPlaceholder]}>
                {todayFocus || "Tap to set today's intention..."}
              </Text>
            )}
          </View>
        </TouchableOpacity>

        {/* Today at a Glance */}
        <Text style={styles.sectionTitle}>Today at a Glance</Text>
        <View style={styles.glanceRow}>
          <GlassCard style={styles.glanceCard}>
            <View style={[styles.glanceMark, { backgroundColor: Colors.good }]} />
            <Text style={[styles.glanceValue, { color: Colors.good }]}>{doneHabitsToday}/{activeHabits.length}</Text>
            <Text style={styles.glanceLabel}>Habits</Text>
          </GlassCard>
          <GlassCard style={styles.glanceCard}>
            <View style={[styles.glanceMark, { backgroundColor: Colors.sky }]} />
            <Text style={[styles.glanceValue, { color: Colors.sky }]}>{doneTodosToday}/{todayTodos.length}</Text>
            <Text style={styles.glanceLabel}>Tasks</Text>
          </GlassCard>
          <GlassCard style={styles.glanceCard}>
            <View style={[styles.glanceMark, { backgroundColor: Colors.gold }]} />
            <Text style={[styles.glanceValue, { color: Colors.gold }]}>{bestStreak}</Text>
            <Text style={styles.glanceLabel}>Longest run</Text>
          </GlassCard>
        </View>

        {/* Quote of the Day */}
        <View style={styles.quoteCard}>
          <Text style={styles.quoteText}>{quote.text}</Text>
          <Text style={styles.quoteAuthor}>{quote.author}</Text>
        </View>

        {/* Weather */}
        {(!settings.weatherApiKey || !settings.newsApiKey) && (
          <GlassCard style={styles.setupCard}>
            <Ionicons name="key-outline" size={28} color={Colors.gold} />
            <Text style={styles.setupTitle}>Setup Required</Text>
            <Text style={styles.setupDesc}>
              Add your free API keys in Settings to unlock weather and news.{'\n\n'}
              • OpenWeatherMap (free): openweathermap.org{'\n'}
              • NewsAPI (free): newsapi.org
            </Text>
          </GlassCard>
        )}

        <Text style={styles.sectionTitle}>Weather</Text>
        {weatherLoading ? (
          <ActivityIndicator color={Colors.accent} style={{ padding: 20 }} />
        ) : weather ? (
          <>
            <GlassCard style={styles.weatherCard} noPadding>
              <View style={styles.weatherGradient}>
                <View style={styles.weatherMain}>
                  <Text style={styles.weatherIcon}>{WEATHER_ICONS[weather.icon] || '🌤️'}</Text>
                  <View style={styles.weatherMainText}>
                    <Text style={styles.weatherTemp}>{weather.temp}°C</Text>
                    <Text style={styles.weatherCity}>{weather.city}</Text>
                    <Text style={styles.weatherDesc}>{weather.description}</Text>
                  </View>
                  <View style={styles.weatherHighLow}>
                    <Text style={styles.weatherHigh}>↑ {weather.high}°</Text>
                    <Text style={styles.weatherLow}>↓ {weather.low}°</Text>
                  </View>
                </View>
                <View style={styles.weatherDetails}>
                  <WeatherDetail icon="thermometer-outline" label="Feels like" value={`${weather.feelsLike}°`} />
                  <WeatherDetail icon="water-outline" label="Humidity" value={`${weather.humidity}%`} />
                  <WeatherDetail icon="speedometer-outline" label="Wind" value={`${weather.windSpeed} m/s`} />
                  {weather.pressure && <WeatherDetail icon="trending-down-outline" label="Pressure" value={`${weather.pressure} hPa`} />}
                </View>
                {(weather.sunrise || weather.sunset) && (
                  <View style={styles.sunRow}>
                    {weather.sunrise ? (
                      <View style={styles.sunItem}>
                        <Text style={styles.sunIcon}>🌅</Text>
                        <Text style={styles.sunLabel}>Sunrise</Text>
                        <Text style={styles.sunValue}>{formatTime(weather.sunrise)}</Text>
                      </View>
                    ) : null}
                    {weather.sunset ? (
                      <View style={styles.sunItem}>
                        <Text style={styles.sunIcon}>🌇</Text>
                        <Text style={styles.sunLabel}>Sunset</Text>
                        <Text style={styles.sunValue}>{formatTime(weather.sunset)}</Text>
                      </View>
                    ) : null}
                    {weather.visibility ? (
                      <View style={styles.sunItem}>
                        <Text style={styles.sunIcon}>👁️</Text>
                        <Text style={styles.sunLabel}>Visibility</Text>
                        <Text style={styles.sunValue}>{Math.round(weather.visibility / 1000)} km</Text>
                      </View>
                    ) : null}
                  </View>
                )}
              </View>
            </GlassCard>

            {/* 5-day Forecast */}
            {forecast.length > 0 && (
              <>
                <Text style={styles.subSectionTitle}>5-Day Forecast</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.forecastScroll}>
                  {forecast.map(day => (
                    <GlassCard key={day.date} style={styles.forecastCard}>
                      <Text style={styles.forecastDay}>{day.dayLabel}</Text>
                      <Text style={styles.forecastIcon}>{WEATHER_ICONS[day.icon] || '🌤️'}</Text>
                      <Text style={styles.forecastHigh}>{day.high}°</Text>
                      <Text style={styles.forecastLow}>{day.low}°</Text>
                    </GlassCard>
                  ))}
                </ScrollView>
              </>
            )}
          </>
        ) : settings.weatherApiKey ? (
          <View style={styles.emptySection}>
            <Text style={styles.emptySectionText}>Pull to refresh weather</Text>
          </View>
        ) : null}

        {/* News */}
        {settings.newsApiKey && (
          <>
            <Text style={styles.sectionTitle}>Top News</Text>

            {/* Category tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll} contentContainerStyle={styles.catContent}>
              {settings.newsCategories.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catBtn, activeNewsCategory === cat && styles.catBtnActive]}
                  onPress={() => switchCategory(cat)}
                >
                  <Text style={[styles.catText, activeNewsCategory === cat && styles.catTextActive]}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
              {ALL_NEWS_CATEGORIES.filter(c => !settings.newsCategories.includes(c as any)).map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={styles.catBtnAdd}
                  onPress={() => {
                    updateSettings({ newsCategories: [...settings.newsCategories, cat as any] });
                    switchCategory(cat);
                  }}
                >
                  <Ionicons name="add" size={12} color={Colors.textMuted} />
                  <Text style={styles.catTextAdd}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {newsLoading && !currentNews.length ? (
              <ActivityIndicator color={Colors.accent} style={{ padding: 20 }} />
            ) : currentNews.length > 0 ? (
              currentNews.map(article => <NewsCard key={article.id} article={article} />)
            ) : (
              <View style={styles.emptySection}>
                <Text style={styles.emptySectionText}>No news loaded. Pull to refresh.</Text>
              </View>
            )}
          </>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

function WeatherDetail({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.weatherDetailItem}>
      <Ionicons name={icon} size={14} color={Colors.textSecondary} />
      <Text style={styles.weatherDetailValue}>{value}</Text>
      <Text style={styles.weatherDetailLabel}>{label}</Text>
    </View>
  );
}

function NewsCard({ article }: { article: NewsArticle }) {
  return (
    <TouchableOpacity
      style={styles.newsCard}
      onPress={() => Linking.openURL(article.url).catch(() => {})}
      activeOpacity={0.8}
    >
      <View style={styles.newsCardInner}>
        <View style={styles.newsSource}>
          <Text style={styles.newsSourceText}>{article.source}</Text>
          <Text style={styles.newsTime}>{formatNewsTime(article.publishedAt)}</Text>
        </View>
        <Text style={styles.newsTitle} numberOfLines={2}>{article.title}</Text>
        {article.description ? (
          <Text style={styles.newsDesc} numberOfLines={2}>{article.description}</Text>
        ) : null}
        <View style={styles.newsReadMore}>
          <Text style={styles.newsReadMoreText}>Read more</Text>
          <Ionicons name="arrow-forward" size={12} color={Colors.accent} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: Theme.spacing.md },
  title: { fontSize: Theme.font.xxxl, fontFamily: Theme.fontFamily.display, color: Colors.text, letterSpacing: -1, marginBottom: 4 },
  date: { fontSize: Theme.font.sm, color: Colors.textSecondary, marginBottom: Theme.spacing.md },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(217,164,65,0.1)', borderRadius: Theme.radius.md,
    padding: Theme.spacing.md, marginBottom: Theme.spacing.md, borderWidth: 1, borderColor: Colors.gold + '44',
  },
  errorText: { fontSize: Theme.font.sm, color: Colors.gold, flex: 1 },

  // Intention
  intentionCard: {
    borderRadius: Theme.radius.lg, padding: Theme.spacing.md,
    marginBottom: Theme.spacing.md, backgroundColor: Colors.card,
    borderWidth: 1, borderColor: Colors.cardBorder,
    borderLeftWidth: 3, borderLeftColor: Colors.purple,
  },
  intentionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  intentionLabel: { fontSize: Theme.font.xs, fontWeight: '700', color: Colors.purple, flex: 1, textTransform: 'uppercase', letterSpacing: 0.5 },
  intentionText: { fontSize: Theme.font.md, color: Colors.text, lineHeight: 22, fontStyle: 'normal' },
  intentionPlaceholder: { color: 'rgba(185,139,196,0.5)', fontStyle: 'italic' },
  intentionInput: { fontSize: Theme.font.md, color: Colors.purple, lineHeight: 22, padding: 0 },

  // Glance
  sectionTitle: { fontSize: Theme.font.lg, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text, marginBottom: Theme.spacing.sm, marginTop: Theme.spacing.lg },
  subSectionTitle: { fontSize: Theme.font.md, fontWeight: '600', color: Colors.textSecondary, marginBottom: Theme.spacing.sm, marginTop: Theme.spacing.md },
  glanceRow: { flexDirection: 'row', gap: Theme.spacing.sm },
  glanceCard: { flex: 1, alignItems: 'flex-start', gap: 6, paddingVertical: Theme.spacing.md },
  glanceMark: { width: 18, height: 3, borderRadius: 2 },
  glanceValue: { fontSize: Theme.font.xl, fontWeight: '800', color: Colors.text },
  glanceLabel: { fontSize: Theme.font.xs, color: Colors.textSecondary, fontWeight: '500' },

  // Quote
  quoteCard: {
    borderRadius: Theme.radius.lg, padding: Theme.spacing.lg,
    marginTop: Theme.spacing.lg, gap: 8, backgroundColor: Colors.card,
    borderWidth: 1, borderColor: Colors.cardBorder,
    borderLeftWidth: 3, borderLeftColor: Colors.gold,
  },
  quoteText: { fontSize: Theme.font.lg, fontFamily: Theme.fontFamily.displayItalic, color: Colors.text, lineHeight: 28 },
  quoteAuthor: { fontSize: Theme.font.sm, color: Colors.gold, fontWeight: '600' },

  // Setup
  setupCard: { alignItems: 'center', gap: Theme.spacing.sm, marginBottom: Theme.spacing.md, paddingVertical: Theme.spacing.lg },
  setupTitle: { fontSize: Theme.font.lg, fontWeight: '700', color: Colors.text },
  setupDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20 },

  // Weather
  weatherCard: { marginBottom: Theme.spacing.sm, overflow: 'hidden' },
  weatherGradient: { padding: Theme.spacing.lg },
  weatherMain: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md, marginBottom: Theme.spacing.lg },
  weatherIcon: { fontSize: 56 },
  weatherMainText: { flex: 1 },
  weatherTemp: { fontSize: Theme.font.display, fontWeight: '800', color: Colors.text, letterSpacing: -2 },
  weatherCity: { fontSize: Theme.font.lg, fontWeight: '600', color: Colors.text },
  weatherDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, textTransform: 'capitalize' },
  weatherHighLow: { alignItems: 'flex-end', gap: 4 },
  weatherHigh: { fontSize: Theme.font.md, fontWeight: '700', color: '#FF9F43' },
  weatherLow: { fontSize: Theme.font.md, fontWeight: '700', color: '#74B9FF' },
  weatherDetails: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: Theme.spacing.md },
  weatherDetailItem: { alignItems: 'center', gap: 3 },
  weatherDetailValue: { fontSize: Theme.font.md, fontWeight: '700', color: Colors.text },
  weatherDetailLabel: { fontSize: Theme.font.xs, color: Colors.textMuted },
  sunRow: { flexDirection: 'row', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: 'rgba(245,233,216,0.06)', paddingTop: Theme.spacing.md },
  sunItem: { alignItems: 'center', gap: 3 },
  sunIcon: { fontSize: 20 },
  sunLabel: { fontSize: Theme.font.xs, color: Colors.textMuted },
  sunValue: { fontSize: Theme.font.sm, fontWeight: '600', color: Colors.text },

  // Forecast
  forecastScroll: { marginBottom: Theme.spacing.sm },
  forecastCard: { width: 72, alignItems: 'center', gap: 4, marginRight: Theme.spacing.sm, paddingVertical: Theme.spacing.md, paddingHorizontal: 8 },
  forecastDay: { fontSize: Theme.font.xs, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  forecastIcon: { fontSize: 26 },
  forecastHigh: { fontSize: Theme.font.sm, fontWeight: '700', color: '#FF9F43' },
  forecastLow: { fontSize: Theme.font.xs, color: '#74B9FF' },

  // News
  catScroll: { marginBottom: Theme.spacing.sm },
  catContent: { paddingRight: Theme.spacing.md, gap: 8, flexDirection: 'row', alignItems: 'center' },
  catBtn: {
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: Theme.radius.full,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
  },
  catBtnActive: { borderColor: Colors.accent, backgroundColor: Colors.accentGlow },
  catText: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '500' },
  catTextActive: { color: Colors.accent },
  catBtnAdd: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: Theme.radius.full,
    borderWidth: 1, borderColor: Colors.cardBorder, borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  catTextAdd: { fontSize: Theme.font.sm, color: Colors.textMuted, fontWeight: '500' },
  newsCard: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.cardBorder, marginBottom: Theme.spacing.sm, overflow: 'hidden',
  },
  newsCardInner: { padding: Theme.spacing.md },
  newsSource: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  newsSourceText: { fontSize: Theme.font.xs, color: Colors.accent, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  newsTime: { fontSize: Theme.font.xs, color: Colors.textMuted },
  newsTitle: { fontSize: Theme.font.md, fontWeight: '700', color: Colors.text, lineHeight: 22, marginBottom: 6 },
  newsDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, lineHeight: 18, marginBottom: 8 },
  newsReadMore: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  newsReadMoreText: { fontSize: Theme.font.xs, color: Colors.accent, fontWeight: '600' },
  emptySection: { padding: Theme.spacing.lg, alignItems: 'center' },
  emptySectionText: { fontSize: Theme.font.sm, color: Colors.textMuted },
});
