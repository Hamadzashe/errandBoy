import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors } from '@/constants/theme';
import { Database } from '@/types/database';

type Notification = Database['public']['Tables']['notifications']['Row'];

interface NotificationToastProps {
  notification: Notification | null;
  onDismiss: () => void;
  onPress?: () => void;
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'message':
      return 'chatbubble';
    case 'application':
      return 'person-add';
    case 'application_status':
      return 'checkmark-circle';
    case 'new_gig':
      return 'briefcase';
    case 'review':
      return 'star';
    default:
      return 'notifications';
  }
};

const getNotificationColor = (type: string) => {
  switch (type) {
    case 'message':
      return '#007AFF';
    case 'application':
      return BrandColors.primary;
    case 'application_status':
      return '#34C759';
    case 'new_gig':
      return '#FF9500';
    case 'review':
      return '#FFD700';
    default:
      return '#8E8E93';
  }
};

export default function NotificationToast({ notification, onDismiss, onPress }: NotificationToastProps) {
  const router = useRouter();
  const slideAnim = useRef(new Animated.Value(-200)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (notification) {
      // Slide in animation
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 50,
          friction: 8,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // Auto dismiss after 5 seconds
      const timer = setTimeout(() => {
        handleDismiss();
      }, 5000);

      return () => clearTimeout(timer);
    } else {
      handleDismiss();
    }
  }, [notification]);

  const handleDismiss = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -200,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  const handlePress = () => {
    if (!notification) return;

    handleDismiss();

    if (onPress) {
      onPress();
      return;
    }

    // Navigate based on notification type
    const data = notification.data as any;
    if (notification.type === 'message' && data?.conversation_id) {
      router.push(`/messages/${data.conversation_id}`);
    } else if (notification.type === 'application' && data?.gig_id) {
      router.push(`/gig/${data.gig_id}`);
    } else if (notification.type === 'application_status' && data?.gig_id) {
      router.push(`/gig/${data.gig_id}`);
    } else if (notification.type === 'new_gig' && data?.gig_id) {
      router.push(`/gig/${data.gig_id}`);
    }
  };

  if (!notification) return null;

  const iconColor = getNotificationColor(notification.type);
  const iconName = getNotificationIcon(notification.type);

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
          opacity: opacityAnim,
        },
      ]}>
      <TouchableOpacity
        style={styles.toast}
        onPress={handlePress}
        activeOpacity={0.9}>
        <View style={[styles.iconContainer, { backgroundColor: `${iconColor}15` }]}>
          <Ionicons name={iconName as any} size={24} color={iconColor} />
        </View>
        <View style={styles.content}>
          <Text style={styles.title} numberOfLines={1}>
            {notification.title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {notification.body}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={handleDismiss}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close" size={18} color="#7A849D" />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    left: 16,
    right: 16,
    zIndex: 9999,
  },
  toast: {
    backgroundColor: BrandColors.white,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#1f2550',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
    borderLeftWidth: 4,
    borderLeftColor: BrandColors.primary,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 4,
  },
  body: {
    fontSize: 13,
    color: '#58607A',
    lineHeight: 18,
  },
  closeButton: {
    padding: 4,
    marginLeft: 8,
  },
});

