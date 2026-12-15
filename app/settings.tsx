import React, { useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, Switch, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { Colors } from '../constants/colors';
import { Theme } from '../constants/theme';
import { GlassCard } from '../components/ui/GlassCard';
import { ScreenBackdrop } from '../components/ui/ScreenBackdrop';
import { useSettingsStore } from '../store/settingsStore';
import { NewsCategory } from '../types';
import { syncReminders } from '../utils/notifications';

const NEWS_CATEGORIES: { id: NewsCategory; label: string; emoji: string }[] = [
  { id: 'general', label: 'General', emoji: '🌍' },
  { id: 'technology', label: 'Technology', emoji: '💻' },
  { id: 'health', label: 'Health', emoji: '🏥' },
  { id: 'science', label: 'Science', emoji: '🔬' },
  { id: 'business', label: 'Business', emoji: '💼' },
  { id: 'sports', label: 'Sports', emoji: '⚽' },
  { id: 'entertainment', label: 'Entertainment', emoji: '🎬' },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useSettingsStore();

  const [weatherKey, setWeatherKey] = useState(settings.weatherApiKey);
  const [newsKey, setNewsKey] = useState(settings.newsApiKey);
  const [openRouterKey, setOpenRouterKey] = useState(settings.openRouterApiKey);
  const [phoneGoal, setPhoneGoal] = useState(settings.phoneUsageGoalMinutes.toString());
  const [briefingTime, setBriefingTime] = useState(settings.dailyBriefingTime);
  const [eodTime, setEodTime] = useState(settings.endOfDayReminderTime);

  const save = () => {
    const goal = parseInt(phoneGoal);
    if (isNaN(goal) || goal < 1) {
      Alert.alert('Invalid', 'Phone usage goal must be a positive number');
      return;
    }
    updateSettings({
      weatherApiKey: weatherKey.trim(),
      newsApiKey: newsKey.trim(),
      openRouterApiKey: openRouterKey.trim(),
      phoneUsageGoalMinutes: goal,
      dailyBriefingTime: briefingTime,
      endOfDayReminderTime: eodTime,
    });
    syncReminders(useSettingsStore.getState().settings).catch(() => {});
    Alert.alert('Saved', 'Settings updated successfully!');
  };

  const toggleNewsCategory = (cat: NewsCategory) => {
    const current = settings.newsCategories;
    const updated = current.includes(cat)
      ? current.filter(c => c !== cat)
      : [...current, cat];
    if (updated.length === 0) return;
    updateSettings({ newsCategories: updated });
  };

  return (
    <View style={styles.container}>
      <ScreenBackdrop />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <TouchableOpacity onPress={save} style={styles.saveBtn}>
          <View style={[styles.saveBtnGrad, { backgroundColor: Colors.accent }]}>
            <Text style={[styles.saveBtnText, { color: Colors.textInverse }]}>Save</Text>
          </View>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Notifications */}
        <SectionHeader title="Notifications" icon="notifications" />
        <GlassCard style={styles.card}>
          <SettingRow
            label="Enable Notifications"
            description="Habit reminders and daily briefings"
          >
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={v => {
                updateSettings({ notificationsEnabled: v });
                syncReminders({ ...useSettingsStore.getState().settings, notificationsEnabled: v }).catch(() => {});
              }}
              trackColor={{ false: Colors.cardBorder, true: Colors.accentGlow }}
              thumbColor={settings.notificationsEnabled ? Colors.accent : Colors.textMuted}
            />
          </SettingRow>
          <Divider />
          <SettingRow label="Daily Briefing" description="Morning overview notification">
            <Switch
              value={settings.dailyBriefingEnabled}
              onValueChange={v => {
                updateSettings({ dailyBriefingEnabled: v });
                syncReminders({ ...useSettingsStore.getState().settings, dailyBriefingEnabled: v }).catch(() => {});
              }}
              trackColor={{ false: Colors.cardBorder, true: Colors.accentGlow }}
              thumbColor={settings.dailyBriefingEnabled ? Colors.accent : Colors.textMuted}
            />
          </SettingRow>
          {settings.dailyBriefingEnabled && (
            <View style={styles.timeRow}>
              <Text style={styles.timeLabel}>Briefing Time</Text>
              <TextInput
                style={styles.timeInput}
                value={briefingTime}
                onChangeText={setBriefingTime}
                placeholder="HH:MM"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          )}
          <Divider />
          <SettingRow label="End-of-Day Report" description="Daily score summary">
            <Switch
              value={settings.endOfDayReminderEnabled}
              onValueChange={v => {
                updateSettings({ endOfDayReminderEnabled: v });
                syncReminders({ ...useSettingsStore.getState().settings, endOfDayReminderEnabled: v }).catch(() => {});
              }}
              trackColor={{ false: Colors.cardBorder, true: Colors.accentGlow }}
              thumbColor={settings.endOfDayReminderEnabled ? Colors.accent : Colors.textMuted}
            />
          </SettingRow>
          {settings.endOfDayReminderEnabled && (
            <View style={styles.timeRow}>
              <Text style={styles.timeLabel}>Reminder Time</Text>
              <TextInput
                style={styles.timeInput}
                value={eodTime}
                onChangeText={setEodTime}
                placeholder="HH:MM"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          )}
        </GlassCard>

        {/* News Categories */}
        <SectionHeader title="News Categories" icon="newspaper" />
        <GlassCard style={styles.card}>
          <Text style={styles.cardDesc}>Select which news topics to show in your Daily Briefing</Text>
          <View style={styles.categoryGrid}>
            {NEWS_CATEGORIES.map(cat => {
              const active = settings.newsCategories.includes(cat.id);
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.catBtn, active && styles.catBtnActive]}
                  onPress={() => toggleNewsCategory(cat.id)}
                >
                  <Text style={styles.catEmoji}>{cat.emoji}</Text>
                  <Text style={[styles.catLabel, active && { color: Colors.accent }]}>{cat.label}</Text>
                  {active && <Ionicons name="checkmark-circle" size={14} color={Colors.accent} style={styles.catCheck} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </GlassCard>

        {/* Phone Usage */}
        <SectionHeader title="Phone Usage Goal" icon="phone-portrait" />
        <GlassCard style={styles.card}>
          <Text style={styles.cardDesc}>
            Daily screen time goal. Log your usage in Reports to track progress and earn points.
          </Text>
          <View style={styles.goalRow}>
            <TextInput
              style={styles.goalInput}
              value={phoneGoal}
              onChangeText={setPhoneGoal}
              keyboardType="numeric"
              placeholder="120"
              placeholderTextColor={Colors.textMuted}
            />
            <Text style={styles.goalUnit}>minutes / day</Text>
          </View>
          <Text style={styles.goalHint}>
            {parseInt(phoneGoal) > 0 ? `≈ ${(parseInt(phoneGoal) / 60).toFixed(1)} hours` : ''}
          </Text>
        </GlassCard>

        {/* Weather API */}
        <SectionHeader title="Weather API" icon="partly-sunny" />
        <GlassCard style={styles.card}>
          <Text style={styles.cardDesc}>
            Free API key from openweathermap.org → My API Keys
          </Text>
          <TextInput
            style={styles.apiInput}
            value={weatherKey}
            onChangeText={setWeatherKey}
            placeholder="Paste your OpenWeatherMap API key"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </GlassCard>

        {/* News API */}
        <SectionHeader title="News API" icon="globe" />
        <GlassCard style={styles.card}>
          <Text style={styles.cardDesc}>
            Free API key from newsapi.org → Get API Key
          </Text>
          <TextInput
            style={styles.apiInput}
            value={newsKey}
            onChangeText={setNewsKey}
            placeholder="Paste your NewsAPI key"
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </GlassCard>

        {/* AI Coach */}
        <SectionHeader title="AI Coach (OpenRouter)" icon="chatbubbles" />
        <GlassCard style={styles.card}>
          <Text style={styles.cardDesc}>
            Powers the AI Coach tab with personalised insights. Get a free key at openrouter.ai
          </Text>
          <TextInput
            style={styles.apiInput}
            value={openRouterKey}
            onChangeText={setOpenRouterKey}
            placeholder="sk-or-v1-..."
            placeholderTextColor={Colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
          />
        </GlassCard>

        {/* About */}
        <SectionHeader title="About" icon="information-circle" />
        <GlassCard style={styles.card}>
          <View style={styles.aboutRow}>
            <Text style={styles.aboutApp}>DailyPlanner</Text>
            <Text style={styles.aboutVersion}>Version 1.0.0</Text>
          </View>
          <Text style={styles.aboutDesc}>
            Your daily companion for habits, tasks, and productivity. Track your progress and build better routines.
          </Text>
        </GlassCard>

        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
}

function SectionHeader({ title, icon }: { title: string; icon: any }) {
  return (
    <View style={styles.sectionHeader}>
      <Ionicons name={icon} size={18} color={Colors.accent} />
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

function SettingRow({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <View style={styles.settingRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.settingLabel}>{label}</Text>
        {description && <Text style={styles.settingDesc}>{description}</Text>}
      </View>
      {children}
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Theme.spacing.md, paddingBottom: Theme.spacing.md, gap: Theme.spacing.md,
  },
  backBtn: { padding: 4 },
  title: { flex: 1, fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  saveBtn: { borderRadius: Theme.radius.md, overflow: 'hidden' },
  saveBtnGrad: { paddingHorizontal: Theme.spacing.md, paddingVertical: Theme.spacing.sm },
  saveBtnText: { fontSize: Theme.font.md, fontWeight: '700', color: Colors.white },
  scroll: { flex: 1 },
  content: { paddingHorizontal: Theme.spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: Theme.spacing.lg, marginBottom: Theme.spacing.sm },
  sectionTitle: { fontSize: Theme.font.md, fontFamily: Theme.fontFamily.bodyBold, color: Colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { marginBottom: 4 },
  cardDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, marginBottom: Theme.spacing.md, lineHeight: 18 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Theme.spacing.md },
  settingLabel: { fontSize: Theme.font.md, fontWeight: '500', color: Colors.text },
  settingDesc: { fontSize: Theme.font.xs, color: Colors.textMuted, marginTop: 2 },
  divider: { height: 1, backgroundColor: Colors.cardBorder, marginVertical: Theme.spacing.md },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Theme.spacing.sm },
  timeLabel: { fontSize: Theme.font.sm, color: Colors.textSecondary },
  timeInput: {
    backgroundColor: Colors.background, borderRadius: Theme.radius.sm, borderWidth: 1,
    borderColor: Colors.cardBorder, color: Colors.text, fontSize: Theme.font.md,
    padding: Theme.spacing.sm, width: 90, textAlign: 'center',
  },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9,
    borderRadius: Theme.radius.full, borderWidth: 1, borderColor: Colors.cardBorder, backgroundColor: Colors.background,
  },
  catBtnActive: { borderColor: Colors.accent, backgroundColor: Colors.accentGlow },
  catEmoji: { fontSize: 16 },
  catLabel: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '500' },
  catCheck: { marginLeft: 2 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: Theme.spacing.md },
  goalInput: {
    backgroundColor: Colors.background, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, color: Colors.text, fontSize: Theme.font.xl, fontWeight: '700',
    padding: Theme.spacing.md, width: 100, textAlign: 'center',
  },
  goalUnit: { fontSize: Theme.font.md, color: Colors.textSecondary },
  goalHint: { fontSize: Theme.font.sm, color: Colors.textMuted, marginTop: 4 },
  apiInput: {
    backgroundColor: Colors.background, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, color: Colors.text, fontSize: Theme.font.sm,
    padding: Theme.spacing.md, fontFamily: 'monospace',
  },
  aboutRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Theme.spacing.sm },
  aboutApp: { fontSize: Theme.font.lg, fontWeight: '800', color: Colors.text },
  aboutVersion: { fontSize: Theme.font.sm, color: Colors.textMuted },
  aboutDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, lineHeight: 18 },
});
