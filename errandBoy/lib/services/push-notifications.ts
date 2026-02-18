import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { supabase } from '../supabase';

// Check if running in Expo Go (push notifications don't work in Expo Go)
const isExpoGo = Constants.appOwnership === 'expo';

// Lazy load expo-notifications to avoid initialization errors in Expo Go
let Notifications: typeof import('expo-notifications') | null = null;

async function getNotifications() {
  if (Notifications) return Notifications;
  
  // Don't load notifications in Expo Go
  if (isExpoGo) {
    return null;
  }
  
  try {
    Notifications = await import('expo-notifications');
    
    // Configure notification handler
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    
    return Notifications;
  } catch (error) {
    console.warn('Failed to load expo-notifications:', error);
    return null;
  }
}

/**
 * Register for push notifications and get the push token
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  try {
    // Push notifications don't work in Expo Go - return early
    if (isExpoGo) {
      return null;
    }

    // Load notifications module
    const NotificationsModule = await getNotifications();
    if (!NotificationsModule) {
      return null;
    }

    // Request permissions
    const { status: existingStatus } = await NotificationsModule.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await NotificationsModule.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.warn('Failed to get push token for push notification!');
      return null;
    }

    // Get the push token
    // Try to get project ID from EAS config, environment variable, or use default
    let projectId: string | undefined;
    
    // First, try to get from EAS config (if using EAS)
    const easProjectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (easProjectId && typeof easProjectId === 'string') {
      projectId = easProjectId;
    }
    
    // If not found, try environment variable
    if (!projectId && process.env.EXPO_PUBLIC_PROJECT_ID) {
      projectId = process.env.EXPO_PUBLIC_PROJECT_ID;
    }
    
    // If still not found, omit projectId - Expo will use default for linked projects
    // This works for development builds and standalone apps
    // Note: Push notifications don't work in Expo Go - you need a development build
    const tokenData = await NotificationsModule.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );

    const token = tokenData.data;

    // Save token to user profile in database
    const { data: { user } } = await supabase.auth.getUser();
    if (user && token) {
      await savePushToken(user.id, token);
    }

    return token;
  } catch (error) {
    console.error('Error registering for push notifications:', error);
    // In Expo Go, push notifications are not supported, so this is expected
    if (error instanceof Error && error.message.includes('Expo Go')) {
      console.warn('Push notifications require a development build. Expo Go does not support push notifications.');
    }
    return null;
  }
}

/**
 * Save push token to user profile
 */
async function savePushToken(userId: string, token: string) {
  try {
    const { error } = await supabase
      .from('users')
      .update({ push_token: token })
      .eq('id', userId);

    if (error) {
      console.error('Error saving push token:', error);
    }
  } catch (error) {
    console.error('Error saving push token:', error);
  }
}

/**
 * Send a push notification to a user
 */
export async function sendPushNotification(
  userId: string,
  title: string,
  body: string,
  data?: any,
): Promise<boolean> {
  try {
    // Get user's push token from database
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('push_token, preferences')
      .eq('id', userId)
      .single();

    if (userError) {
      console.warn(`Error fetching user data for push notification: ${userError.message}`);
      return false;
    }

    if (!userData?.push_token) {
      console.warn(`No push token found for user ${userId}`);
      return false;
    }

    // Check if user has push notifications enabled
    const preferences = userData.preferences as any;
    if (preferences && preferences.push_notifications === false) {
      console.log(`Push notifications disabled for user ${userId}`);
      return false;
    }

    // Send push notification using Expo's push notification service
    const message = {
      to: userData.push_token,
      sound: 'default',
      title,
      body,
      data: data || {},
      priority: 'high' as const,
    };

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Failed to send push notification:', errorText);
      return false;
    }

    const result = await response.json();
    if (result.data?.status === 'error') {
      console.error('Push notification error:', result.data.message);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error sending push notification:', error);
    return false;
  }
}

/**
 * Schedule a local notification (for testing or immediate display)
 */
export async function scheduleLocalNotification(
  title: string,
  body: string,
  data?: any,
  seconds: number = 0,
) {
  try {
    if (isExpoGo) return;
    
    const NotificationsModule = await getNotifications();
    if (!NotificationsModule) return;
    
    await NotificationsModule.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: true,
      },
      trigger: seconds > 0 ? { seconds } : null,
    });
  } catch (error) {
    console.error('Error scheduling local notification:', error);
  }
}

/**
 * Get notification permissions status
 */
export async function getNotificationPermissions() {
  if (isExpoGo) {
    return { status: 'denied' as const, canAskAgain: false, granted: false };
  }
  
  const NotificationsModule = await getNotifications();
  if (!NotificationsModule) {
    return { status: 'denied' as const, canAskAgain: false, granted: false };
  }
  
  return await NotificationsModule.getPermissionsAsync();
}

/**
 * Request notification permissions
 */
export async function requestNotificationPermissions() {
  if (isExpoGo) {
    return { status: 'denied' as const, canAskAgain: false, granted: false };
  }
  
  const NotificationsModule = await getNotifications();
  if (!NotificationsModule) {
    return { status: 'denied' as const, canAskAgain: false, granted: false };
  }
  
  return await NotificationsModule.requestPermissionsAsync();
}

