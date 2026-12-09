import { Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold } from '@expo-google-fonts/archivo';
import { SourceSans3_400Regular, SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ensureDeck } from '@/core/deck';
import { autoSync } from '@/data/sync';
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
    // Cloud backup: shortly after start, and each time the app goes to the background.
    const t = setTimeout(() => autoSync('start'), 4000);
    const sub = AppState.addEventListener('change', (s) => s === 'background' && autoSync('background'));
    return () => {
      clearTimeout(t);
      sub.remove();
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
