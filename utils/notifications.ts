import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('habits', {
      name: 'Habit Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#3D8EFF',
    });
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function parseClock(time: string): { hour: number; minute: number } | null {
  const [hourStr, minuteStr] = time.split(':');
  const hour = parseInt(hourStr, 10);
  const minute = parseInt(minuteStr, 10);
  if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

async function cancelByType(type: string): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const mine = all.filter(n => n.content.data?.type === type);
  await Promise.all(mine.map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

export async function scheduleHabitNotification(
  habitId: string,
  habitName: string,
  time: string
): Promise<string | null> {
  try {
    await cancelHabitNotifications(habitId);
    const clock = parseClock(time);
    if (!clock) return null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Habit Reminder',
        body: `Time for: ${habitName}`,
        sound: true,
        data: { habitId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: clock.hour,
        minute: clock.minute,
      } as any,
    });
    return id;
  } catch (e) {
    console.error('scheduleHabitNotification failed:', e);
    return null;
  }
}

export async function scheduleChildHabitNotification(
  parentHabitId: string,
  childName: string,
  time: string
): Promise<string | null> {
  try {
    const clock = parseClock(time);
    if (!clock) return null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Habit Reminder',
        body: `Time for: ${childName}`,
        sound: true,
        data: { habitId: parentHabitId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: clock.hour,
        minute: clock.minute,
      } as any,
    });
    return id;
  } catch (e) {
    console.error('scheduleChildHabitNotification failed:', e);
    return null;
  }
}

export async function cancelHabitNotifications(habitId: string): Promise<void> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    const mine = all.filter(n => n.content.data?.habitId === habitId);
    await Promise.all(mine.map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  } catch (e) {
    console.error('cancelHabitNotifications failed:', e);
  }
}

export async function scheduleEndOfDayReminder(time: string): Promise<void> {
  try {
    const clock = parseClock(time);
    if (!clock) return;
    await cancelByType('eod');

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Daily Summary',
        body: 'See how today went — habits, tasks, and what is still open.',
        sound: true,
        data: { type: 'eod' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: clock.hour,
        minute: clock.minute,
      } as any,
    });
  } catch (e) {
    console.error('scheduleEndOfDayReminder failed:', e);
  }
}

export async function scheduleDailyBriefing(time: string): Promise<void> {
  try {
    const clock = parseClock(time);
    if (!clock) return;
    await cancelByType('briefing');

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Morning briefing',
        body: 'Your habits and tasks for today are ready.',
        sound: true,
        data: { type: 'briefing' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: clock.hour,
        minute: clock.minute,
      } as any,
    });
  } catch (e) {
    console.error('scheduleDailyBriefing failed:', e);
  }
}

export async function syncReminders(settings: {
  notificationsEnabled: boolean;
  dailyBriefingEnabled: boolean;
  dailyBriefingTime: string;
  endOfDayReminderEnabled: boolean;
  endOfDayReminderTime: string;
}): Promise<void> {
  if (!settings.notificationsEnabled) {
    await cancelByType('eod');
    await cancelByType('briefing');
    return;
  }
  if (settings.endOfDayReminderEnabled) await scheduleEndOfDayReminder(settings.endOfDayReminderTime);
  else await cancelByType('eod');
  if (settings.dailyBriefingEnabled) await scheduleDailyBriefing(settings.dailyBriefingTime);
  else await cancelByType('briefing');
}

export async function cancelOrphanedNotifications(activeHabitIds: Set<string>): Promise<void> {
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    const orphaned = all.filter(n => {
      const habitId = n.content.data?.habitId as string | undefined;
      return habitId && !activeHabitIds.has(habitId);
    });
    await Promise.all(orphaned.map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  } catch {}
}

// Convert 24h "HH:MM" to display format "h:mm AM/PM"
export function formatTime12h(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m.toString().padStart(2, '0')} ${period}`;
}

// Convert "h:mm AM/PM" or "HH:MM" to 24h "HH:MM"
export function parseTimeTo24h(time: string): string {
  if (!time.includes('AM') && !time.includes('PM')) return time;
  const [timePart, period] = time.split(' ');
  const [h, m] = timePart.split(':').map(Number);
  let hour24 = h;
  if (period === 'PM' && h !== 12) hour24 = h + 12;
  if (period === 'AM' && h === 12) hour24 = 0;
  return `${hour24.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}
