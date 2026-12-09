import { Redirect, Tabs } from 'expo-router';

import { TabIcon } from '@/components/tab-icons';
import { useProfile } from '@/core/profile';
import { fonts, usePalette } from '@/theme/tokens';

/** Today · Learn · Practice · Countdown, on every main screen (Hick's law: four doors, no more). */
export default function TabLayout() {
  const p = usePalette();
  const [profile] = useProfile();
  if (!profile.onboarded) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.band,
        tabBarInactiveTintColor: p.mute,
        tabBarStyle: { backgroundColor: p.bg, borderTopColor: p.line, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fonts.head, fontSize: 12 },
        sceneStyle: { backgroundColor: p.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: ({ color }) => <TabIcon name="today" color={String(color)} /> }} />
      <Tabs.Screen name="learn" options={{ title: 'Learn', tabBarIcon: ({ color }) => <TabIcon name="learn" color={String(color)} /> }} />
      <Tabs.Screen name="practice" options={{ title: 'Practice', tabBarIcon: ({ color }) => <TabIcon name="practice" color={String(color)} /> }} />
      <Tabs.Screen name="countdown" options={{ title: 'Countdown', tabBarIcon: ({ color }) => <TabIcon name="countdown" color={String(color)} /> }} />
    </Tabs>
  );
}
