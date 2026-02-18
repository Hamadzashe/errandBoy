import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/lib/supabase';
import { Database } from '@/types/database';
import { getUserProfile } from '@/lib/services/users';
import { notifyNewGig } from '@/lib/services/notifications';
import { registerForPushNotificationsAsync } from '@/lib/services/push-notifications';
import Constants from 'expo-constants';

// Check if running in Expo Go (push notifications don't work in Expo Go)
const isExpoGo = Constants.appOwnership === 'expo';

// Lazy load expo-notifications to avoid initialization errors in Expo Go
let NotificationsModule: typeof import('expo-notifications') | null = null;

async function getNotificationsModule() {
  if (NotificationsModule) return NotificationsModule;
  if (isExpoGo) return null;
  
  try {
    NotificationsModule = await import('expo-notifications');
    return NotificationsModule;
  } catch (error) {
    console.warn('Failed to load expo-notifications:', error);
    return null;
  }
}

type Notification = Database['public']['Tables']['notifications']['Row'];

interface NotificationContextType {
  currentNotification: Notification | null;
  dismissNotification: () => void;
  showGigPopup: (gigId: string, minimumPrice?: number) => void;
  dismissGigPopup: () => void;
  currentGigPopup: { gigId: string; minimumPrice?: number } | null;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [currentNotification, setCurrentNotification] = useState<Notification | null>(null);
  const [currentGigPopup, setCurrentGigPopup] = useState<{ gigId: string; minimumPrice?: number } | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    if (user) {
      loadUserProfile();
      registerForPushNotificationsAsync(); // Register for push notifications
      const cleanup = setupNotificationListener();
      
      // Set up notification handlers (only if not in Expo Go)
      let notificationReceivedListener: any = null;
      let notificationResponseListener: any = null;
      
      if (!isExpoGo) {
        getNotificationsModule().then((Notifications) => {
          if (!Notifications) return;
          
          notificationReceivedListener = Notifications.addNotificationReceivedListener((notification) => {
            const data = notification.request.content.data;
            if (data?.type === 'new_gig' && data?.gig_id) {
              const minimumPrice = data?.minimum_price || (data?.original_price ? data.original_price * 0.5 : undefined);
              setCurrentGigPopup({ gigId: data.gig_id, minimumPrice });
            } else {
              // For other notifications, show as regular notification
              setCurrentNotification({
                id: notification.request.identifier,
                user_id: user.id,
                type: data?.type || 'system',
                title: notification.request.content.title || '',
                body: notification.request.content.body || '',
                data: data || {},
                read: false,
                created_at: new Date().toISOString(),
              } as Notification);
            }
          });
          
          notificationResponseListener = Notifications.addNotificationResponseReceivedListener((response) => {
            const data = response.notification.request.content.data;
            if (data?.gig_id) {
              // Navigate to gig details if needed
              // You can use router here if needed
            }
          });
        });
      }

      return () => {
        cleanup();
        if (notificationReceivedListener) {
          notificationReceivedListener.remove();
        }
        if (notificationResponseListener) {
          notificationResponseListener.remove();
        }
      };
    }
  }, [user]);

  const loadUserProfile = async () => {
    if (!user) return;
    const { data } = await getUserProfile(user.id);
    if (data) setUserProfile(data);
  };

  const setupNotificationListener = () => {
    if (!user) return;

    // Listen for new notifications
    const subscription = supabase
      .channel(`notifications:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newNotification = payload.new as Notification;
          
          // If it's a new_gig notification, show popup instead of toast
          if (newNotification.type === 'new_gig') {
            const data = newNotification.data as any;
            if (data?.gig_id) {
              // Calculate minimum price (fair fee) - 50% of original price
              const minimumPrice = data?.minimum_price || (data?.original_price ? data.original_price * 0.5 : undefined);
              setCurrentGigPopup({ gigId: data.gig_id, minimumPrice });
            }
          } else {
            // For other notifications, show toast
            setCurrentNotification(newNotification);
          }
        },
      )
      .subscribe();

    // Listen for new gigs that match user skills
    const gigSubscription = supabase
      .channel('new-gigs')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'gigs',
          filter: 'status=eq.available',
        },
        async (payload) => {
          const newGig = payload.new as any;
          await checkAndNotifyMatchingGig(newGig);
        },
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
      gigSubscription.unsubscribe();
    };
  };

  const checkAndNotifyMatchingGig = async (gig: any) => {
    if (!user || !userProfile) return;

    // Don't notify if user created the gig
    if (gig.creator_id === user.id) return;

    // Check if gig category matches user skills/bio
    const userSkills = userProfile.bio
      ? userProfile.bio.toLowerCase().split(',').map((s: string) => s.trim())
      : [];
    
    const gigCategory = gig.category?.toLowerCase() || '';
    
    // Check if category matches any skill
    const matches = userSkills.some((skill: string) => {
      if (!skill) return false;
      // Check if skill contains category or category contains skill
      return skill.includes(gigCategory) || gigCategory.includes(skill) || 
             skill.includes(gig.category?.toLowerCase() || '');
    });

    // Also check common category matches
    const categoryKeywords: { [key: string]: string[] } = {
      cleaning: ['cleaning', 'clean', 'housekeeping', 'maid'],
      repair: ['repair', 'fix', 'maintenance', 'handyman', 'plumber', 'electrician'],
      outdoor: ['outdoor', 'gardening', 'landscaping', 'yard', 'lawn'],
      professional: ['professional', 'marketing', 'design', 'developer', 'writer'],
      moving: ['moving', 'transport', 'delivery', 'logistics'],
    };

    const categoryMatch = categoryKeywords[gigCategory]?.some(keyword =>
      userSkills.some((skill: string) => skill.includes(keyword))
    );

    if (matches || categoryMatch) {
      // Create notification for matching gig
      // Include original price in data for minimum price calculation
      const result = await notifyNewGig(
        user.id,
        gig.id,
        gig.title || 'New Gig',
        gig.category || 'Other',
        {
          original_price: typeof gig.price === 'number' ? gig.price : parseFloat(gig.price),
          minimum_price: (typeof gig.price === 'number' ? gig.price : parseFloat(gig.price)) * 0.5, // Fair fee = 50% of original
        }
      );
      
      // Only show popup if notification was created successfully
      if (result.data && !result.error) {
        const minimumPrice = (typeof gig.price === 'number' ? gig.price : parseFloat(gig.price)) * 0.5;
        setCurrentGigPopup({ gigId: gig.id, minimumPrice });
      }
    }
  };

  const dismissNotification = () => {
    setCurrentNotification(null);
  };

  const showGigPopup = (gigId: string, minimumPrice?: number) => {
    setCurrentGigPopup({ gigId, minimumPrice });
  };

  const dismissGigPopup = () => {
    setCurrentGigPopup(null);
  };

  return (
    <NotificationContext.Provider value={{ 
      currentNotification, 
      dismissNotification,
      showGigPopup,
      dismissGigPopup,
      currentGigPopup,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
}

