import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { NotificationProvider, useNotification } from '@/contexts/NotificationContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { RoleProvider } from '@/contexts/RoleContext';
import NotificationToast from '@/components/NotificationToast';
import GigPopup from '@/components/GigPopup';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootLayoutContent() {
  const { currentNotification, dismissNotification, currentGigPopup, dismissGigPopup } = useNotification();
  const { currentTheme } = useTheme();

  return (
    <NavigationThemeProvider value={currentTheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="auth/login"
          options={{ title: 'Login', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="auth/signup"
          options={{ title: 'Sign Up', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="auth/forgot-password"
          options={{ title: 'Reset Password', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="gig/[id]"
          options={{ title: 'Gig Details', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="post-gig"
          options={{ title: 'Post a Gig', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="professional/index"
          options={{ title: 'Professional Jobs', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="messages/index"
          options={{ title: 'Messages', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="messages/[id]"
          options={{ title: 'Chat', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="settings"
          options={{ title: 'Settings', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen
          name="notifications"
          options={{ title: 'Notifications', headerShown: false, presentation: 'card' }}
        />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack>
      <NotificationToast
        notification={currentNotification}
        onDismiss={dismissNotification}
      />
      {currentGigPopup && (
        <GigPopup
          gigId={currentGigPopup.gigId}
          minimumPrice={currentGigPopup.minimumPrice}
          onDismiss={dismissGigPopup}
        />
      )}
      <StatusBar style={currentTheme === 'dark' ? 'light' : 'dark'} />
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RoleProvider>
        <NotificationProvider>
          <RootLayoutContent />
        </NotificationProvider>
      </RoleProvider>
    </ThemeProvider>
  );
}
