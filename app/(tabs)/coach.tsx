import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator,
  Alert, FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { todayKey } from '../../domain/dates';
import { streakGap } from '../../domain/habits';

import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { GlassCard } from '../../components/ui/GlassCard';
import { ScreenBackdrop } from '../../components/ui/ScreenBackdrop';
import { useSettingsStore } from '../../store/settingsStore';
import { useHabitsStore } from '../../store/habitsStore';
import { useTodosStore } from '../../store/todosStore';
import { useMoodStore } from '../../store/moodStore';
import { usePhoneUsageStore } from '../../store/phoneUsageStore';
import { useAIStore } from '../../store/aiStore';
import { buildUserContext } from '../../services/aiCoach';

type Tab = 'chat' | 'brief' | 'review' | 'suggestions' | 'recovery';
type GeneratingSection = 'brief' | 'review' | 'suggestions' | 'recovery' | 'chat' | null;

export default function CoachScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<Tab>('chat');
  const [chatInput, setChatInput] = useState('');
  const [generatingSection, setGeneratingSection] = useState<GeneratingSection>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const chatRef = useRef<FlatList>(null);
  const autoGenAttempted = useRef(false);

  const { settings } = useSettingsStore();
  const { habits } = useHabitsStore();
  const { todos } = useTodosStore();
  const { hydrate: hydrateMood } = useMoodStore();

  const {
    dailyBrief, weeklyReview, habitSuggestions, streakRecoveries,
    chatHistory,
    hydrate, runDailyBrief, runWeeklyReview, runHabitSuggestions,
    runStreakRecovery, sendChat, clearChat, clearStreakRecovery,
  } = useAIStore();

  const apiKey = settings.openRouterApiKey;
  const today = todayKey();
  const activeHabitsCount = habits.filter(h => h.isActive).length;
  const generating = generatingSection !== null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.all([
        hydrate(),
        hydrateMood(),
        useHabitsStore.getState().hydrate(),
        useTodosStore.getState().hydrate(),
        usePhoneUsageStore.getState().hydrate(),
        useSettingsStore.getState().hydrate(),
      ]);
      if (cancelled) return;
      const key = useSettingsStore.getState().settings.openRouterApiKey;
      const brief = useAIStore.getState().dailyBrief;
      if (key && !autoGenAttempted.current && (!brief || brief.date !== todayKey())) {
        autoGenAttempted.current = true;
        handleGenerateBrief();
      }
    })();
    return () => { cancelled = true };
  }, []);

  useEffect(() => {
    if (chatHistory.length > 0) {
      setTimeout(() => chatRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [chatHistory.length]);

  function getContext() {
    const state = useSettingsStore.getState().settings;
    const day = todayKey();
    return buildUserContext({
      habits: useHabitsStore.getState().habits,
      todos: useTodosStore.getState().todos,
      moods: useMoodStore.getState().getRecentMoods(7),
      phoneLogs: usePhoneUsageStore.getState().logs,
      phoneGoalMinutes: state.phoneUsageGoalMinutes,
      todayFocus: state.todayFocusDate === day ? state.todayFocus : '',
    });
  }

  function showError(msg: string) {
    setInlineError(msg);
    setTimeout(() => setInlineError(null), 5000);
  }

  async function handleGenerateBrief() {
    const key = useSettingsStore.getState().settings.openRouterApiKey;
    if (!key) return showError('Add your OpenRouter API key in Settings to use the AI Coach.');
    setGeneratingSection('brief');
    try { await runDailyBrief(getContext(), key); }
    catch (e: any) { showError(e.message ?? 'Failed to generate brief'); }
    finally { setGeneratingSection(null); }
  }

  async function handleWeeklyReview() {
    if (!apiKey) return showError('Add your OpenRouter API key in Settings to use the AI Coach.');
    setGeneratingSection('review');
    try { await runWeeklyReview(getContext(), apiKey); }
    catch (e: any) { showError(e.message ?? 'Failed to generate review'); }
    finally { setGeneratingSection(null); }
  }

  async function handleHabitSuggestions() {
    if (!apiKey) return showError('Add your OpenRouter API key in Settings to use the AI Coach.');
    setGeneratingSection('suggestions');
    try { await runHabitSuggestions(getContext(), apiKey); }
    catch (e: any) { showError(e.message ?? 'Failed to generate suggestions'); }
    finally { setGeneratingSection(null); }
  }

  async function handleStreakRecovery(habitId: string, habitName: string, daysMissed: number) {
    if (!apiKey) return showError('Add your OpenRouter API key in Settings to use the AI Coach.');
    setGeneratingSection('recovery');
    try { await runStreakRecovery(habitId, habitName, daysMissed, getContext(), apiKey); }
    catch (e: any) { showError(e.message ?? 'Failed to generate recovery plan'); }
    finally { setGeneratingSection(null); }
  }

  async function handleSendChat() {
    const msg = chatInput.trim();
    if (!msg || generating) return;
    if (!apiKey) return showError('Add your OpenRouter API key in Settings to use the AI Coach.');
    setChatInput('');
    setGeneratingSection('chat');
    try { await sendChat(msg, getContext(), apiKey); }
    catch (e: any) { showError(e.message ?? 'Failed to send message'); }
    finally { setGeneratingSection(null); }
  }

  const brokenStreakHabits = habits.flatMap(habit => {
    const gap = streakGap(habit, today);
    return gap ? [{ ...habit, daysMissed: gap.daysMissed }] : [];
  });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={82}
    >
      <View style={styles.container}>
        <ScreenBackdrop />

        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.aiIcon, { backgroundColor: Colors.purple }]}>
              <Ionicons name="chatbubbles" size={18} color={Colors.textInverse} />
            </View>
            <View>
              <Text style={styles.headerTitle}>AI Coach</Text>
              <Text style={styles.headerSub}>{activeHabitsCount} habits · {todos.length} tasks · 7 days context</Text>
            </View>
          </View>
          {generating && <ActivityIndicator color={Colors.purple} size="small" />}
        </View>

        {/* Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabContent}>
          {([
            { id: 'chat', label: 'Chat', icon: 'chatbubble-outline' },
            { id: 'brief', label: 'Daily Brief', icon: 'sunny-outline' },
            { id: 'review', label: 'Weekly', icon: 'calendar-outline' },
            { id: 'suggestions', label: 'Suggestions', icon: 'bulb-outline' },
            { id: 'recovery', label: 'Recovery', icon: 'refresh-outline' },
          ] as { id: Tab; label: string; icon: any }[]).map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tab, activeTab === tab.id && styles.tabActive]}
              onPress={() => setActiveTab(tab.id)}
            >
              <Ionicons name={tab.icon} size={14} color={activeTab === tab.id ? Colors.purple : Colors.textMuted} />
              <Text style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}>{tab.label}</Text>
              {tab.id === 'recovery' && brokenStreakHabits.length > 0 && (
                <View style={styles.badge}><Text style={styles.badgeText}>{brokenStreakHabits.length}</Text></View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Inline error banner */}
        {inlineError && (
          <View style={styles.errorBanner}>
            <Ionicons name="warning-outline" size={14} color={Colors.gold} />
            <Text style={styles.errorBannerText}>{inlineError}</Text>
            <TouchableOpacity onPress={() => setInlineError(null)}>
              <Ionicons name="close" size={14} color={Colors.gold} />
            </TouchableOpacity>
          </View>
        )}

        {/* Tab Content */}
        {activeTab === 'chat' && (
          <ChatTab
            chatRef={chatRef}
            chatHistory={chatHistory}
            chatInput={chatInput}
            setChatInput={setChatInput}
            onSend={handleSendChat}
            onClear={() => Alert.alert('Clear Chat', 'Remove all messages?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clear', style: 'destructive', onPress: clearChat },
            ])}
            generating={generating}
          />
        )}

        {activeTab === 'brief' && (
          <BriefTab
            brief={dailyBrief}
            today={today}
            generating={generating}
            onGenerate={handleGenerateBrief}
          />
        )}

        {activeTab === 'review' && (
          <ReviewTab
            review={weeklyReview}
            generating={generating}
            onGenerate={handleWeeklyReview}
          />
        )}

        {activeTab === 'suggestions' && (
          <SuggestionsTab
            suggestions={habitSuggestions}
            generating={generating}
            onGenerate={handleHabitSuggestions}
          />
        )}

        {activeTab === 'recovery' && (
          <RecoveryTab
            brokenHabits={brokenStreakHabits}
            recoveries={streakRecoveries}
            generating={generating}
            onGenerate={handleStreakRecovery}
            onDismiss={clearStreakRecovery}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// ── Chat Tab ───────────────────────────────────────────────────────────────────

function ChatTab({ chatRef, chatHistory, chatInput, setChatInput, onSend, onClear, generating }: any) {
  const TAB_BAR_HEIGHT = 82;

  const QUICK_PROMPTS = [
    "How am I doing this week?",
    "What habit should I focus on today?",
    "Give me a motivational push",
    "What patterns do you see in my data?",
    "Suggest a morning routine",
  ];

  return (
    <View style={{ flex: 1, marginBottom: TAB_BAR_HEIGHT }}>
      <FlatList
        ref={chatRef}
        data={chatHistory}
        keyExtractor={m => m.id}
        contentContainerStyle={styles.chatContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          chatHistory.length === 0 ? (
            <View style={styles.chatEmpty}>
              <Text style={styles.chatEmptyIcon}>🤖</Text>
              <Text style={styles.chatEmptyTitle}>Your Personal Coach</Text>
              <Text style={styles.chatEmptyDesc}>
                Ask anything about your habits, productivity, or goals. I have access to your last 7 days of data.
              </Text>
              <Text style={styles.quickPromptsLabel}>Quick questions:</Text>
              <View style={styles.quickPrompts}>
                {QUICK_PROMPTS.map(p => (
                  <TouchableOpacity key={p} style={styles.quickPrompt} onPress={() => setChatInput(p)}>
                    <Text style={styles.quickPromptText}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null
        }
        ListFooterComponent={
          generating ? (
            <View style={styles.typingBubble}>
              <ActivityIndicator size="small" color={Colors.purple} />
              <Text style={styles.typingText}>Coach is thinking...</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant]}>
            {item.role === 'assistant' && (
              <View style={styles.bubbleAvatar}>
                <Ionicons name="chatbubble-ellipses" size={12} color={Colors.purple} />
              </View>
            )}
            <View style={[styles.bubbleContent, item.role === 'user' ? styles.bubbleContentUser : styles.bubbleContentAssistant]}>
              <Text style={[styles.bubbleText, item.role === 'user' && styles.bubbleTextUser]}>
                {item.content}
              </Text>
            </View>
          </View>
        )}
      />
      <View style={styles.chatInputRow}>
        {chatHistory.length > 0 && (
          <TouchableOpacity onPress={onClear} style={styles.clearBtn}>
            <Ionicons name="trash-outline" size={18} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
        <TextInput
          style={styles.chatInput}
          value={chatInput}
          onChangeText={setChatInput}
          placeholder="Ask your coach anything..."
          placeholderTextColor={Colors.textMuted}
          multiline
          maxLength={500}
          returnKeyType="send"
          onSubmitEditing={onSend}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!chatInput.trim() || generating) && styles.sendBtnDisabled]}
          onPress={onSend}
          disabled={!chatInput.trim() || generating}
        >
          <View style={[styles.sendBtnGrad, { backgroundColor: Colors.purple }]}>
            <Ionicons name="send" size={16} color={Colors.textInverse} />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Daily Brief Tab ────────────────────────────────────────────────────────────

function BriefTab({ brief, today, generating, onGenerate }: any) {
  const isToday = brief?.date === today;
  return (
    <ScrollView style={styles.tabScroll2} contentContainerStyle={styles.tabContent2} showsVerticalScrollIndicator={false}>
      <View style={styles.tabHeaderRow}>
        <View>
          <Text style={styles.tabSectionTitle}>Morning Brief</Text>
          <Text style={styles.tabSectionSub}>Your personalised daily coaching message</Text>
        </View>
        <TouchableOpacity style={styles.generateBtn} onPress={onGenerate} disabled={generating}>
          {generating ? <ActivityIndicator size="small" color={Colors.purple} /> : (
            <>
              <Ionicons name="refresh" size={14} color={Colors.purple} />
              <Text style={styles.generateBtnText}>{isToday ? 'Refresh' : 'Generate'}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {brief ? (
        <View style={styles.aiCard}>
          <View style={styles.aiCardHeader}>
            <Ionicons name="sunny-outline" size={16} color={Colors.purple} />
            <Text style={styles.aiCardDate}>{isToday ? 'Today' : brief.date}</Text>
          </View>
          <Text style={styles.aiCardContent}>{brief.content}</Text>
        </View>
      ) : (
        <EmptyAICard
          icon="sunny-outline"
          title="No brief yet"
          desc={generating ? "Generating your brief..." : "Tap Generate to get your personalised morning coaching message."}
          generating={generating}
        />
      )}
    </ScrollView>
  );
}

// ── Weekly Review Tab ──────────────────────────────────────────────────────────

function ReviewTab({ review, generating, onGenerate }: any) {
  return (
    <ScrollView style={styles.tabScroll2} contentContainerStyle={styles.tabContent2} showsVerticalScrollIndicator={false}>
      <View style={styles.tabHeaderRow}>
        <View>
          <Text style={styles.tabSectionTitle}>Weekly Review</Text>
          <Text style={styles.tabSectionSub}>AI-generated summary of your week</Text>
        </View>
        <TouchableOpacity style={styles.generateBtn} onPress={onGenerate} disabled={generating}>
          {generating ? <ActivityIndicator size="small" color={Colors.purple} /> : (
            <>
              <Ionicons name="refresh" size={14} color={Colors.purple} />
              <Text style={styles.generateBtnText}>{review ? 'Refresh' : 'Generate'}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {review ? (
        <View style={[styles.aiCard, { borderLeftColor: Colors.accent }]}>
          <View style={styles.aiCardHeader}>
            <Ionicons name="calendar" size={16} color={Colors.accent} />
            <Text style={[styles.aiCardDate, { color: Colors.accent }]}>Week of {review.weekStart}</Text>
          </View>
          <Text style={styles.aiCardContent}>{review.content}</Text>
        </View>
      ) : (
        <EmptyAICard
          icon="calendar-outline"
          title="No review yet"
          desc={generating ? "Generating your weekly review..." : "Tap Generate for an AI-written review of your week's performance."}
          generating={generating}
        />
      )}
    </ScrollView>
  );
}

// ── Suggestions Tab ────────────────────────────────────────────────────────────

function SuggestionsTab({ suggestions, generating, onGenerate }: any) {
  return (
    <ScrollView style={styles.tabScroll2} contentContainerStyle={styles.tabContent2} showsVerticalScrollIndicator={false}>
      <View style={styles.tabHeaderRow}>
        <View>
          <Text style={styles.tabSectionTitle}>Habit Suggestions</Text>
          <Text style={styles.tabSectionSub}>AI recommendations based on your patterns</Text>
        </View>
        <TouchableOpacity style={styles.generateBtn} onPress={onGenerate} disabled={generating}>
          {generating ? <ActivityIndicator size="small" color={Colors.purple} /> : (
            <>
              <Ionicons name="refresh" size={14} color={Colors.purple} />
              <Text style={styles.generateBtnText}>{suggestions ? 'Refresh' : 'Analyse'}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {suggestions ? (
        <>
          <View style={[styles.aiCard, { borderLeftColor: Colors.gold }]}>
            <View style={styles.aiCardHeader}>
              <Ionicons name="bulb" size={16} color={Colors.gold} />
              <Text style={[styles.aiCardDate, { color: Colors.gold }]}>
                {format(new Date(suggestions.generatedAt), 'MMM d, h:mm a')}
              </Text>
            </View>
            <Text style={styles.aiCardContent}>{suggestions.content}</Text>
          </View>
        </>
      ) : (
        <EmptyAICard
          icon="bulb-outline"
          title="No suggestions yet"
          desc={generating ? "Analysing your patterns..." : "Tap Analyse to get personalised habit recommendations based on your data."}
          generating={generating}
        />
      )}
    </ScrollView>
  );
}

// ── Recovery Tab ───────────────────────────────────────────────────────────────

function RecoveryTab({ brokenHabits, recoveries, generating, onGenerate, onDismiss }: any) {
  return (
    <ScrollView style={styles.tabScroll2} contentContainerStyle={styles.tabContent2} showsVerticalScrollIndicator={false}>
      <Text style={styles.tabSectionTitle}>Streak Recovery</Text>
      <Text style={[styles.tabSectionSub, { marginBottom: Theme.spacing.md }]}>AI recovery plans for broken streaks</Text>

      {brokenHabits.length === 0 && recoveries.length === 0 && (
        <EmptyAICard
          icon="ribbon-outline"
          title="All streaks intact!"
          desc="No broken streaks right now. Keep it up! Recovery plans will appear here when you miss a day."
          generating={false}
        />
      )}

      {brokenHabits.map((h: any) => {
        const recovery = recoveries.find((r: any) => r.habitId === h.id);
        return (
          <View key={h.id} style={styles.recoveryItem}>
            <View style={styles.recoveryHeader}>
              <View style={styles.recoveryHabitInfo}>
                <Text style={styles.recoveryHabitIcon}>{h.icon}</Text>
                <View>
                  <Text style={styles.recoveryHabitName}>{h.name}</Text>
                  <Text style={styles.recoveryHabitMeta}>
                    Missed {h.daysMissed} day{h.daysMissed === 1 ? '' : 's'}
                  </Text>
                </View>
              </View>
              {!recovery && (
                <TouchableOpacity
                  style={styles.generateSmallBtn}
                  onPress={() => onGenerate(h.id, h.name, h.daysMissed || 1)}
                  disabled={generating}
                >
                  {generating ? (
                    <ActivityIndicator size="small" color={Colors.purple} />
                  ) : (
                    <Text style={styles.generateSmallBtnText}>Get Plan</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>

            {recovery && (
              <View style={styles.recoveryPlan}>
                <View style={styles.recoveryPlanHeader}>
                  <Ionicons name="checkmark-circle" size={14} color={Colors.good} />
                  <Text style={styles.recoveryPlanTitle}>Recovery Plan</Text>
                  <TouchableOpacity onPress={() => onDismiss(h.id)} style={{ marginLeft: 'auto' }}>
                    <Ionicons name="close" size={16} color={Colors.textMuted} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.recoveryPlanContent}>{recovery.plan}</Text>
                <TouchableOpacity
                  style={styles.refreshSmallBtn}
                  onPress={() => onGenerate(h.id, h.name, h.daysMissed || 1)}
                  disabled={generating}
                >
                  <Ionicons name="refresh" size={12} color={Colors.textMuted} />
                  <Text style={styles.refreshSmallBtnText}>New plan</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

function EmptyAICard({ icon, title, desc, generating }: { icon: any; title: string; desc: string; generating: boolean }) {
  return (
    <GlassCard style={styles.emptyCard}>
      {generating ? (
        <ActivityIndicator size="large" color={Colors.purple} />
      ) : (
        <Ionicons name={icon} size={40} color={Colors.textMuted} />
      )}
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDesc}>{desc}</Text>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Theme.spacing.md, paddingBottom: Theme.spacing.sm,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  aiIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.display, color: Colors.text },
  headerSub: { fontSize: Theme.font.xs, color: Colors.purple, fontWeight: '500' },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(217,164,65,0.12)', borderBottomWidth: 1,
    borderBottomColor: Colors.gold + '33', paddingHorizontal: Theme.spacing.md, paddingVertical: 10,
  },
  errorBannerText: { flex: 1, fontSize: Theme.font.xs, color: Colors.gold },

  // Tabs
  tabScroll: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: Colors.cardBorder },
  tabContent: { paddingHorizontal: Theme.spacing.md, gap: 6, paddingBottom: 12 },
  tab: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: Theme.radius.full,
    borderWidth: 1, borderColor: 'transparent',
  },
  tabActive: { borderColor: Colors.purple + '55', backgroundColor: Colors.purpleGlow },
  tabText: { fontSize: Theme.font.sm, color: Colors.textMuted, fontWeight: '500' },
  tabTextActive: { color: Colors.purple },
  badge: {
    backgroundColor: Colors.bad, borderRadius: 8, minWidth: 16, height: 16,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
  },
  badgeText: { fontSize: 10, color: Colors.white, fontWeight: '700' },

  // Tab content
  tabScroll2: { flex: 1 },
  tabContent2: { padding: Theme.spacing.md, paddingBottom: 100 },
  tabHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Theme.spacing.md },
  tabSectionTitle: { fontSize: Theme.font.lg, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  tabSectionSub: { fontSize: Theme.font.sm, color: Colors.textSecondary, marginTop: 2 },

  generateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderColor: Colors.purple + '55', borderRadius: Theme.radius.full,
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: Colors.purpleGlow,
  },
  generateBtnText: { fontSize: Theme.font.sm, color: Colors.purple, fontWeight: '600' },

  // AI Card
  aiCard: {
    borderRadius: Theme.radius.lg, padding: Theme.spacing.md,
    backgroundColor: Colors.card,
    borderWidth: 1, borderColor: Colors.cardBorder,
    borderLeftWidth: 3, borderLeftColor: Colors.purple,
    gap: 10,
  },
  aiCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  aiCardDate: { fontSize: Theme.font.xs, color: Colors.purple, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  aiCardContent: { fontSize: Theme.font.md, color: Colors.text, lineHeight: 24 },

  // Empty state
  emptyCard: { alignItems: 'center', gap: Theme.spacing.sm, paddingVertical: Theme.spacing.xl },
  emptyTitle: { fontSize: Theme.font.lg, fontWeight: '700', color: Colors.text },
  emptyDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20, paddingHorizontal: Theme.spacing.md },

  // Chat
  chatContent: { padding: Theme.spacing.md, paddingBottom: 20, flexGrow: 1 },
  chatEmpty: { alignItems: 'center', paddingVertical: Theme.spacing.xl, gap: 10 },
  chatEmptyIcon: { fontSize: 48 },
  chatEmptyTitle: { fontSize: Theme.font.xl, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  chatEmptyDesc: { fontSize: Theme.font.sm, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20, paddingHorizontal: 20 },
  quickPromptsLabel: { fontSize: Theme.font.xs, color: Colors.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 8 },
  quickPrompts: { gap: 8, width: '100%' },
  quickPrompt: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, padding: Theme.spacing.sm, paddingHorizontal: Theme.spacing.md,
  },
  quickPromptText: { fontSize: Theme.font.sm, color: Colors.textSecondary },
  bubble: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12, gap: 8 },
  bubbleUser: { justifyContent: 'flex-end' },
  bubbleAssistant: { justifyContent: 'flex-start' },
  bubbleAvatar: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.purpleGlow,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.purple + '44',
    flexShrink: 0,
  },
  bubbleContent: { maxWidth: '80%', borderRadius: 18, padding: 12, paddingHorizontal: 14 },
  bubbleContentUser: { backgroundColor: Colors.purple, borderBottomRightRadius: 4 },
  bubbleContentAssistant: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: Theme.font.sm, color: Colors.text, lineHeight: 20 },
  bubbleTextUser: { color: Colors.white },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 34, marginBottom: 12 },
  typingText: { fontSize: Theme.font.sm, color: Colors.textMuted, fontStyle: 'italic' },
  chatInputRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
    padding: Theme.spacing.md, borderTopWidth: 1, borderTopColor: Colors.cardBorder,
    backgroundColor: Colors.background,
  },
  clearBtn: { padding: 10 },
  chatInput: {
    flex: 1, backgroundColor: Colors.card, borderRadius: 20, borderWidth: 1,
    borderColor: Colors.cardBorder, color: Colors.text, fontSize: Theme.font.md,
    paddingHorizontal: 14, paddingVertical: 10, maxHeight: 100,
  },
  sendBtn: { borderRadius: 22, overflow: 'hidden' },
  sendBtnDisabled: { opacity: 0.4 },
  sendBtnGrad: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },

  // Recovery
  recoveryItem: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.lg, borderWidth: 1,
    borderColor: Colors.cardBorder, marginBottom: Theme.spacing.md, overflow: 'hidden',
  },
  recoveryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Theme.spacing.md },
  recoveryHabitInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recoveryHabitIcon: { fontSize: 28 },
  recoveryHabitName: { fontSize: Theme.font.md, fontWeight: '600', color: Colors.text },
  recoveryHabitMeta: { fontSize: Theme.font.xs, color: Colors.bad },
  generateSmallBtn: {
    borderWidth: 1, borderColor: Colors.purple + '55', borderRadius: Theme.radius.full,
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: Colors.purpleGlow,
  },
  generateSmallBtnText: { fontSize: Theme.font.sm, color: Colors.purple, fontWeight: '600' },
  recoveryPlan: {
    margin: Theme.spacing.sm, borderRadius: Theme.radius.md, padding: Theme.spacing.md, gap: 8,
    backgroundColor: Colors.goodGlow, borderWidth: 1, borderColor: Colors.good + '44',
  },
  recoveryPlanHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recoveryPlanTitle: { fontSize: Theme.font.sm, fontWeight: '700', color: Colors.good },
  recoveryPlanContent: { fontSize: Theme.font.sm, color: Colors.text, lineHeight: 21 },
  refreshSmallBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  refreshSmallBtnText: { fontSize: Theme.font.xs, color: Colors.textMuted },
});
