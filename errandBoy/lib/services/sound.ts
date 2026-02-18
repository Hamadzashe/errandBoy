import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Play notification sound/haptic feedback
 * Uses system sounds on native platforms
 */
export async function playNotificationSound() {
  try {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      // Use haptics for tactile feedback (system sound will be handled by OS)
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    // For web, system notifications will handle sound
  } catch (error) {
    console.log('Could not play notification sound:', error);
  }
}

/**
 * Play haptic feedback for button presses
 */
export async function playHapticFeedback(style: 'light' | 'medium' | 'heavy' = 'light') {
  try {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const hapticStyle = 
        style === 'light' ? Haptics.ImpactFeedbackStyle.Light :
        style === 'medium' ? Haptics.ImpactFeedbackStyle.Medium :
        Haptics.ImpactFeedbackStyle.Heavy;
      
      await Haptics.impactAsync(hapticStyle);
    }
  } catch (error) {
    // Ignore errors
  }
}

