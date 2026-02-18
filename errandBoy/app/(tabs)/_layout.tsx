import { useEffect } from 'react';
import { Tabs, useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, ActivityIndicator, View } from 'react-native';

import { BrandColors, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/hooks/use-auth';

const TAB_BAR_HEIGHT = Platform.select({ ios: 90, android: 78, default: 72 });

export default function TabLayout() {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  // Protect tabs - redirect unauthenticated users to login
  useEffect(() => {
    if (authLoading) return; // Wait for auth to load

    const inAuthGroup = segments[0] === 'auth';
    const inTabsGroup = segments[0] === '(tabs)';

    if (!user && inTabsGroup) {
      // User is not authenticated but trying to access tabs
      router.replace('/auth/login');
    } else if (user && inAuthGroup) {
      // User is authenticated but in auth screens (shouldn't happen, but safety check)
      router.replace('/(tabs)/home');
    }
  }, [user, authLoading, segments, router]);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: palette.background }}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.tint,
        tabBarInactiveTintColor: palette.tabIconDefault,
        tabBarStyle: {
          height: TAB_BAR_HEIGHT,
          paddingBottom: Platform.select({ ios: 26, android: 18, default: 18 }),
          paddingTop: 14,
          borderTopWidth: 0,
          backgroundColor: palette.card,
          elevation: 12,
          shadowColor: BrandColors.black,
          shadowOpacity: 0.08,
          shadowOffset: { width: 0, height: -4 },
          shadowRadius: 10,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="gigs"
        options={{
          title: 'My Gigs',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'briefcase' : 'briefcase-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: 'Menu',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'grid' : 'grid-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="reviews"
        options={{
          href: null, // Hide from tab bar
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          href: null, // Hide from tab bar
        }}
      />
    </Tabs>
  );
}
