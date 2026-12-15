import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Modal, ScrollView, Switch, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '../../constants/colors';
import { Theme } from '../../constants/theme';
import { HabitCategory, ChildHabit, Habit } from '../../types';
import { HABIT_AREAS } from '../../domain/areas';
import { useHabitsStore } from '../../store/habitsStore';
import { TimePicker } from '../ui/TimePicker';
import { formatTime12h } from '../../utils/notifications';
import {
  requestNotificationPermissions,
  scheduleHabitNotification,
  scheduleChildHabitNotification,
  cancelHabitNotifications,
} from '../../utils/notifications';

const CATEGORIES: HabitCategory[] = [...HABIT_AREAS];

const ICONS = ['💊', '🏃', '🧘', '📚', '😴', '💧', '🥗', '✏️', '🎯', '💪',
  '🧠', '📖', '🌿', '🎵', '💰', '🚫', '🍎', '☕', '🌞', '📝', '🚴', '🏋️', '🧹', '🛁'];

const LINKED_APPS = [
  { name: 'Apple Journal', scheme: 'journaling://' },
  { name: 'Apple Health', scheme: 'x-apple-health://' },
  { name: 'Duolingo', scheme: 'duolingo://' },
  { name: 'Headspace', scheme: 'headspace://' },
  { name: 'Calm', scheme: 'calm://' },
  { name: 'Strava', scheme: 'strava://' },
  { name: 'Nike Run Club', scheme: 'nikerunclub://' },
];

interface AddHabitModalProps {
  visible: boolean;
  onClose: () => void;
  editHabit?: Habit;
}

export function AddHabitModal({ visible, onClose, editHabit }: AddHabitModalProps) {
  const { addHabit, updateHabit } = useHabitsStore();
  const isEdit = !!editHabit;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'good' | 'bad'>('good');
  const [category, setCategory] = useState<HabitCategory>('Health');
  const [icon, setIcon] = useState('🎯');
  const [linkedApp, setLinkedApp] = useState('');
  const [linkedAppName, setLinkedAppName] = useState('');
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifTime, setNotifTime] = useState('08:00');
  const [children, setChildren] = useState<Array<{ name: string; time: string; id?: string }>>([]);
  const [newChildName, setNewChildName] = useState('');
  const [newChildTime, setNewChildTime] = useState('08:00');
  const [editingChildIdx, setEditingChildIdx] = useState<number | null>(null);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showChildTimePicker, setShowChildTimePicker] = useState(false);
  const [customCatInput, setCustomCatInput] = useState('');
  const [extraCategories, setExtraCategories] = useState<string[]>([]);
  const [completionMode, setCompletionMode] = useState<'binary' | 'count'>('binary');
  const [targetCount, setTargetCount] = useState('1');
  const [unit, setUnit] = useState('');

  // Sync state when editHabit changes or modal opens
  useEffect(() => {
    if (visible) {
      if (editHabit) {
        setName(editHabit.name);
        setDescription(editHabit.description || '');
        setType(editHabit.type);
        setCategory(editHabit.category);
        setIcon(editHabit.icon);
        setLinkedApp(editHabit.linkedApp || '');
        setLinkedAppName(editHabit.linkedAppName || '');
        setNotifEnabled(editHabit.notification?.enabled ?? false);
        setNotifTime(editHabit.notification?.times?.[0] || '08:00');
        setChildren(editHabit.children.map(c => ({ name: c.name, time: c.time, id: c.id })));
        setCompletionMode(editHabit.completionMode ?? 'binary');
        setTargetCount(String(editHabit.targetCount ?? 1));
        setUnit(editHabit.unit ?? '');
        // Restore custom category so it shows in the grid
        if (!CATEGORIES.includes(editHabit.category)) {
          setExtraCategories([editHabit.category]);
        } else {
          setExtraCategories([]);
        }
      } else {
        setName(''); setDescription(''); setType('good');
        setCategory('Health'); setIcon('🎯'); setLinkedApp('');
        setLinkedAppName(''); setNotifEnabled(false); setNotifTime('08:00');
        setChildren([]); setNewChildName(''); setNewChildTime('08:00');
        setEditingChildIdx(null);
        setCompletionMode('binary'); setTargetCount('1'); setUnit('');
        setExtraCategories([]);
      }
    }
  }, [visible, editHabit?.id]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter a habit name.');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    // Handle notifications
    if (notifEnabled) {
      const granted = await requestNotificationPermissions();
      if (!granted) {
        Alert.alert('Permission denied', 'Enable notifications in Settings to use reminders.');
      } else {
        if (isEdit && editHabit) await cancelHabitNotifications(editHabit.id);
        // Will schedule after we have the ID
      }
    } else if (isEdit && editHabit) {
      await cancelHabitNotifications(editHabit.id);
    }

    const habitData = {
      name: name.trim(),
      description: description.trim(),
      type,
      category,
      icon,
      color: Colors.categoryColors[category],
      notification: { enabled: notifEnabled, times: notifEnabled ? [notifTime] : [] },
      linkedApp: linkedApp || undefined,
      linkedAppName: linkedAppName || undefined,
      children: children.map((c, i) => ({
        name: c.name,
        time: c.time,
        id: c.id ?? `child_${Date.now()}_${i}`,
      })),
      isActive: true,
      pointsPerCompletion: 10,
      completionMode,
      targetCount: completionMode === 'count' ? (parseInt(targetCount, 10) || 1) : 1,
      unit: completionMode === 'count' ? unit.trim() : undefined,
    };

    let habitId: string;
    if (isEdit && editHabit) {
      updateHabit(editHabit.id, habitData);
      habitId = editHabit.id;
    } else {
      const id = Date.now().toString();
      addHabit({ ...habitData, id } as any);
      habitId = id;
    }

    if (notifEnabled) {
      scheduleHabitNotification(habitId, name.trim(), notifTime).catch(() => {});
    }

    // Schedule per-child notifications (children always get their own reminders if they have a time)
    for (const child of children) {
      if (child.time) {
        scheduleChildHabitNotification(habitId, child.name, child.time).catch(() => {});
      }
    }

    onClose();
  };

  const addOrUpdateChild = () => {
    if (!newChildName.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (editingChildIdx !== null) {
      setChildren(ch => ch.map((c, i) =>
        i === editingChildIdx ? { ...c, name: newChildName.trim(), time: newChildTime } : c
      ));
      setEditingChildIdx(null);
    } else {
      setChildren(c => [...c, { name: newChildName.trim(), time: newChildTime }]);
    }
    setNewChildName('');
    setNewChildTime('08:00');
    setShowChildTimePicker(false);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.title}>{isEdit ? 'Edit Habit' : 'New Habit'}</Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.save}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Type */}
            <View style={styles.typeRow}>
              {(['good', 'bad'] as const).map(t => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeBtn,
                    t === 'good' && type === 'good' && styles.typeBtnGood,
                    t === 'bad' && type === 'bad' && styles.typeBtnBad,
                  ]}
                  onPress={() => { setType(t); Haptics.selectionAsync(); }}
                >
                  <Text style={[styles.typeBtnText,
                    t === 'good' && type === 'good' && { color: Colors.good },
                    t === 'bad' && type === 'bad' && { color: Colors.bad },
                  ]}>
                    {t === 'good' ? '✅ Good Habit' : '🚫 Bad Habit'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Label text="Name" />
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Morning Run"
              placeholderTextColor={Colors.textMuted}
            />

            <Label text="Description (optional)" />
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="What does this habit involve?"
              placeholderTextColor={Colors.textMuted}
              multiline
            />

            <Label text="Icon" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {ICONS.map(ic => (
                <TouchableOpacity
                  key={ic}
                  style={[styles.iconBtn, icon === ic && styles.iconBtnSelected]}
                  onPress={() => { setIcon(ic); Haptics.selectionAsync(); }}
                >
                  <Text style={styles.iconText}>{ic}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Label text="Category" />
            <View style={styles.categoryGrid}>
              {[...CATEGORIES, ...extraCategories].map(cat => {
                const catColor = Colors.categoryColors[cat] ?? Colors.accent;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.categoryBtn,
                      category === cat && {
                        backgroundColor: catColor + '33',
                        borderColor: catColor,
                      }]}
                    onPress={() => { setCategory(cat); Haptics.selectionAsync(); }}
                  >
                    <Text style={[styles.categoryText, category === cat && { color: catColor }]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {/* Add custom category */}
            <View style={styles.customCatRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={customCatInput}
                onChangeText={setCustomCatInput}
                placeholder="Add custom category…"
                placeholderTextColor={Colors.textMuted}
                returnKeyType="done"
                onSubmitEditing={() => {
                  const val = customCatInput.trim();
                  if (val && ![...CATEGORIES, ...extraCategories].includes(val)) {
                    setExtraCategories(prev => [...prev, val]);
                    setCategory(val);
                  }
                  setCustomCatInput('');
                }}
              />
              <TouchableOpacity
                style={styles.customCatBtn}
                onPress={() => {
                  const val = customCatInput.trim();
                  if (val && ![...CATEGORIES, ...extraCategories].includes(val)) {
                    setExtraCategories(prev => [...prev, val]);
                    setCategory(val);
                  }
                  setCustomCatInput('');
                }}
              >
                <Ionicons name="add" size={20} color={Colors.accent} />
              </TouchableOpacity>
            </View>

            {/* Completion Mode — only for good habits */}
            {type === 'good' && (
              <>
                <Label text="Completion Type" />
                <View style={styles.typeRow}>
                  <TouchableOpacity
                    style={[styles.typeBtn, completionMode === 'binary' && styles.typeBtnGood]}
                    onPress={() => { setCompletionMode('binary'); Haptics.selectionAsync(); }}
                  >
                    <Text style={[styles.typeBtnText, completionMode === 'binary' && { color: Colors.good }]}>
                      ✅ Done / Not Done
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.typeBtn, completionMode === 'count' && { borderColor: Colors.accent, backgroundColor: Colors.accentGlow }]}
                    onPress={() => { setCompletionMode('count'); Haptics.selectionAsync(); }}
                  >
                    <Text style={[styles.typeBtnText, completionMode === 'count' && { color: Colors.accent }]}>
                      🔢 Count Target
                    </Text>
                  </TouchableOpacity>
                </View>

                {completionMode === 'count' && (
                  <View style={styles.countSetupRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.countSetupLabel}>Target</Text>
                      <TextInput
                        style={styles.input}
                        value={targetCount}
                        onChangeText={setTargetCount}
                        keyboardType="numeric"
                        placeholder="e.g. 100"
                        placeholderTextColor={Colors.textMuted}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.countSetupLabel}>Unit (optional)</Text>
                      <TextInput
                        style={styles.input}
                        value={unit}
                        onChangeText={setUnit}
                        placeholder="reps, cal, min…"
                        placeholderTextColor={Colors.textMuted}
                        autoCapitalize="none"
                      />
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Notification */}
            <View style={styles.row}>
              <View>
                <Text style={styles.labelInline}>Reminder</Text>
                {notifEnabled && (
                  <Text style={styles.timeDisplay}>{formatTime12h(notifTime)}</Text>
                )}
              </View>
              <Switch
                value={notifEnabled}
                onValueChange={v => { setNotifEnabled(v); if (v) setShowTimePicker(true); }}
                trackColor={{ false: Colors.cardBorder, true: Colors.accentGlow }}
                thumbColor={notifEnabled ? Colors.accent : Colors.textMuted}
              />
            </View>

            {notifEnabled && (
              <>
                <TouchableOpacity
                  style={styles.timeToggleBtn}
                  onPress={() => setShowTimePicker(s => !s)}
                >
                  <Ionicons name="time-outline" size={16} color={Colors.accent} />
                  <Text style={styles.timeToggleText}>
                    {showTimePicker ? 'Hide time picker' : `Change time · ${formatTime12h(notifTime)}`}
                  </Text>
                  <Ionicons name={showTimePicker ? 'chevron-up' : 'chevron-down'} size={14} color={Colors.accent} />
                </TouchableOpacity>
                {showTimePicker && (
                  <TimePicker value={notifTime} onChange={setNotifTime} />
                )}
              </>
            )}

            {/* Linked App */}
            <Label text="Link to App (optional)" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <TouchableOpacity
                style={[styles.appBtn, !linkedApp && styles.appBtnSelected]}
                onPress={() => { setLinkedApp(''); setLinkedAppName(''); }}
              >
                <Text style={styles.appBtnText}>None</Text>
              </TouchableOpacity>
              {LINKED_APPS.map(app => (
                <TouchableOpacity
                  key={app.name}
                  style={[styles.appBtn, linkedApp === app.scheme && styles.appBtnSelected]}
                  onPress={() => { setLinkedApp(app.scheme); setLinkedAppName(app.name); }}
                >
                  <Text style={styles.appBtnText}>{app.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Sub-habits */}
            <Label text="Sub-Habits (e.g. vitamins at different times)" />
            {children.map((c, i) => (
              <View
                key={`${c.name}_${c.time}_${i}`}
                style={[styles.childRow, editingChildIdx === i && styles.childRowEditing]}
              >
                <Text style={styles.childItemText}>{c.name}</Text>
                <Text style={styles.childItemTime}>{formatTime12h(c.time)}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingChildIdx(i);
                    setNewChildName(c.name);
                    setNewChildTime(c.time);
                    setShowChildTimePicker(false);
                  }}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons name="pencil-outline" size={16} color={Colors.accent} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setChildren(ch => ch.filter((_, idx) => idx !== i));
                    if (editingChildIdx === i) {
                      setEditingChildIdx(null);
                      setNewChildName('');
                      setNewChildTime('08:00');
                    }
                  }}
                >
                  <Ionicons name="close-circle" size={20} color={Colors.bad} />
                </TouchableOpacity>
              </View>
            ))}
            <View style={styles.addChildRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={newChildName}
                onChangeText={setNewChildName}
                placeholder={editingChildIdx !== null ? 'Edit sub-habit name' : 'Sub-habit name'}
                placeholderTextColor={Colors.textMuted}
                returnKeyType="done"
                onSubmitEditing={addOrUpdateChild}
              />
              <TouchableOpacity
                style={styles.timeChipBtn}
                onPress={() => setShowChildTimePicker(s => !s)}
              >
                <Ionicons name="time-outline" size={14} color={Colors.accent} />
                <Text style={styles.timeChipText}>{formatTime12h(newChildTime)}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addChildBtn} onPress={addOrUpdateChild}>
                <Ionicons
                  name={editingChildIdx !== null ? 'checkmark' : 'add'}
                  size={20}
                  color={Colors.accent}
                />
              </TouchableOpacity>
              {editingChildIdx !== null && (
                <TouchableOpacity
                  style={styles.cancelChildBtn}
                  onPress={() => {
                    setEditingChildIdx(null);
                    setNewChildName('');
                    setNewChildTime('08:00');
                  }}
                >
                  <Ionicons name="close" size={20} color={Colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
            {showChildTimePicker && (
              <TimePicker value={newChildTime} onChange={setNewChildTime} />
            )}

            <View style={{ height: 60 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Label({ text }: { text: string }) {
  return <Text style={styles.label}>{text}</Text>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Theme.spacing.md, paddingTop: Theme.spacing.lg,
    borderBottomWidth: 1, borderBottomColor: Colors.cardBorder,
  },
  title: { fontSize: Theme.font.lg, fontFamily: Theme.fontFamily.displaySemi, color: Colors.text },
  cancel: { fontSize: Theme.font.md, color: Colors.textSecondary },
  save: { fontSize: Theme.font.md, fontWeight: '700', color: Colors.accent },
  scroll: { flex: 1, padding: Theme.spacing.md },
  label: {
    fontSize: 11, fontWeight: '700', color: Colors.textMuted,
    marginBottom: 8, marginTop: Theme.spacing.md, textTransform: 'uppercase', letterSpacing: 0.8,
  },
  labelInline: { fontSize: Theme.font.md, fontWeight: '500', color: Colors.text },
  input: {
    backgroundColor: Colors.card, borderRadius: Theme.radius.md, borderWidth: 1,
    borderColor: Colors.cardBorder, color: Colors.text, fontSize: Theme.font.md,
    padding: Theme.spacing.md,
  },
  textArea: { height: 80, textAlignVertical: 'top' },
  typeRow: { flexDirection: 'row', gap: Theme.spacing.sm, marginTop: Theme.spacing.md },
  typeBtn: {
    flex: 1, padding: Theme.spacing.md, borderRadius: Theme.radius.md,
    borderWidth: 1, borderColor: Colors.cardBorder, backgroundColor: Colors.card, alignItems: 'center',
  },
  typeBtnGood: { borderColor: Colors.good, backgroundColor: Colors.goodGlow },
  typeBtnBad: { borderColor: Colors.bad, backgroundColor: Colors.badGlow },
  typeBtnText: { fontSize: Theme.font.md, fontWeight: '600', color: Colors.textSecondary },
  iconBtn: {
    width: 48, height: 48, borderRadius: Theme.radius.sm, backgroundColor: Colors.card,
    alignItems: 'center', justifyContent: 'center', marginRight: 8,
  },
  iconBtnSelected: { borderWidth: 2, borderColor: Colors.accent },
  iconText: { fontSize: 24 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryBtn: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: Theme.radius.full,
    borderWidth: 1, borderColor: Colors.cardBorder, backgroundColor: Colors.card,
  },
  categoryText: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '500' },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: Theme.spacing.md,
  },
  timeDisplay: { fontSize: Theme.font.sm, color: Colors.accent, marginTop: 2, fontWeight: '600' },
  timeToggleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 8, marginBottom: 8, paddingVertical: 6,
  },
  timeToggleText: { fontSize: Theme.font.sm, color: Colors.accent, flex: 1 },
  appBtn: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Theme.radius.full,
    borderWidth: 1, borderColor: Colors.cardBorder, backgroundColor: Colors.card, marginRight: 8,
  },
  appBtnSelected: { borderColor: Colors.accent, backgroundColor: Colors.accentGlow },
  appBtnText: { fontSize: Theme.font.sm, color: Colors.textSecondary, fontWeight: '500' },
  childRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.card,
    borderRadius: Theme.radius.md, padding: Theme.spacing.sm, marginBottom: 6, gap: 8,
  },
  childItemText: { flex: 1, color: Colors.text, fontSize: Theme.font.sm },
  childItemTime: { color: Colors.accent, fontSize: Theme.font.xs, fontWeight: '600' },
  addChildRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  timeChipBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.accentGlow, borderRadius: Theme.radius.full,
    paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: Colors.accent + '55',
  },
  timeChipText: { fontSize: Theme.font.xs, color: Colors.accent, fontWeight: '600' },
  addChildBtn: {
    width: 44, height: 44, borderRadius: Theme.radius.md,
    backgroundColor: Colors.accentGlow, alignItems: 'center', justifyContent: 'center',
  },
  cancelChildBtn: {
    width: 44, height: 44, borderRadius: Theme.radius.md,
    backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.cardBorder,
    alignItems: 'center', justifyContent: 'center',
  },
  childRowEditing: {
    borderWidth: 1, borderColor: Colors.accent + '66', backgroundColor: Colors.accentGlow,
  },
  countSetupRow: {
    flexDirection: 'row', gap: Theme.spacing.sm, marginTop: Theme.spacing.sm,
  },
  countSetupLabel: {
    fontSize: Theme.font.xs, color: Colors.textMuted, fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6,
  },
  customCatRow: {
    flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8,
  },
  customCatBtn: {
    width: 44, height: 44, borderRadius: Theme.radius.md,
    backgroundColor: Colors.accentGlow, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.accent + '55',
  },
});
