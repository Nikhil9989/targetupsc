import { Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import { SourceSans3_400Regular, SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ensureDeck } from '@/core/deck';
import { listen, reschedule } from '@/data/notify';
import { wakeNarrator } from '@/data/narrator';
import { autoSync } from '@/data/sync';
import { startFocusSync } from '@/data/focus-sync';
import { isRinging } from '@/data/focus-native';
import { autoStudio } from '@/content/studio';
import { usePalette } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Archivo_500Medium,
    Archivo_700Bold,
    Archivo_800ExtraBold,
    SourceSans3_400Regular,
    SourceSans3_600SemiBold,
  });
  const p = usePalette();

  useEffect(() => {
    ensureDeck();
    // Listen mode: pick up a unit still being read, and the place it reached.
    wakeNarrator();
    // Focus lock: the phone's lock schedule follows the plan and what's done.
    const stopFocus = startFocusSync();
    const t3 = setTimeout(() => isRinging() && router.push('/wake'), 500);
    // Cloud backup: shortly after start, and each time the app goes to the background.
    const t = setTimeout(() => autoSync('start'), 4000);
    // Studio (the PC): new lectures, lessons and Indian Express notes, on start and when you come back.
    const t2 = setTimeout(() => autoStudio(), 6000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        autoStudio();
        // the wake-up alarm is ringing: straight to the three cards
        if (isRinging()) router.push('/wake');
      }
      if (s !== 'background') return;
      autoSync('background');
      reschedule().catch(() => {}); // reminders follow today's plan and skip a quiz already done
    });
    // Reminders: refresh the next days' set on start; a tap opens the screen it names.
    reschedule().catch(() => {});
    const stop = listen((url) => router.push(url as never));
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
      clearTimeout(t3);
      sub.remove();
      stop();
      stopFocus();
    };
  }, []);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg } }} />
    </SafeAreaProvider>
  );
}
