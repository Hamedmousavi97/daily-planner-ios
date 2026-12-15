import { useEffect, useCallback } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Fraunces_500Medium,
  Fraunces_500Medium_Italic,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import {
  Karla_400Regular,
  Karla_500Medium,
  Karla_600SemiBold,
  Karla_700Bold,
  Karla_800ExtraBold,
} from '@expo-google-fonts/karla';
import { useSettingsStore } from '../store/settingsStore';
import { useHabitsStore } from '../store/habitsStore';
import { useTodosStore } from '../store/todosStore';
import { usePhoneUsageStore } from '../store/phoneUsageStore';
import { useMoodStore } from '../store/moodStore';
import { useAIStore } from '../store/aiStore';
import { Colors } from '../constants/colors';
import { requestNotificationPermissions, syncReminders } from '../utils/notifications';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { hydrate: hydrateSettings } = useSettingsStore();
  const { hydrate: hydrateHabits } = useHabitsStore();
  const { hydrate: hydrateTodos } = useTodosStore();
  const { hydrate: hydrateUsage } = usePhoneUsageStore();
  const { hydrate: hydrateMood } = useMoodStore();
  const { hydrate: hydrateAI } = useAIStore();

  const [fontsLoaded] = useFonts({
    Fraunces_500Medium,
    Fraunces_500Medium_Italic,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Karla_400Regular,
    Karla_500Medium,
    Karla_600SemiBold,
    Karla_700Bold,
    Karla_800ExtraBold,
  });

  useEffect(() => {
    const init = async () => {
      await Promise.all([
        hydrateSettings(), hydrateHabits(), hydrateTodos(), hydrateUsage(), hydrateMood(), hydrateAI(),
      ]);
      const { settings } = useSettingsStore.getState();
      if (settings.notificationsEnabled) {
        await requestNotificationPermissions();
      }
      await syncReminders(settings);
    };
    init();
  }, []);

  const onLayout = useCallback(async () => {
    if (fontsLoaded) await SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  useEffect(() => { onLayout(); }, [onLayout]);

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }} onLayout={onLayout}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: Colors.background },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="settings"
            options={{
              headerShown: false,
              presentation: 'card',
              animation: 'slide_from_right',
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
