import { supabase } from '../supabase';
import { Database } from '@/types/database';
import { sendPushNotification } from './push-notifications';

type Notification = Database['public']['Tables']['notifications']['Row'];
type NotificationInsert = Database['public']['Tables']['notifications']['Insert'];
type NotificationUpdate = Database['public']['Tables']['notifications']['Update'];

/**
 * Get all notifications for a user
 */
export async function getUserNotifications(userId: string) {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      // If table doesn't exist, return empty array instead of throwing
      if (error.code === 'PGRST205' || error.message?.includes('not find the table')) {
        console.warn('Notifications table not found. Please run the SQL migration.');
        return { data: [], error: null };
      }
      throw error;
    }

    return { data: data as Notification[], error: null };
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return { data: [], error: error as Error };
  }
}

/**
 * Get unread notifications count
 */
export async function getUnreadCount(userId: string) {
  try {
    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('read', false);

    if (error) {
      // If table doesn't exist, return 0 instead of throwing
      if (error.code === 'PGRST205' || error.message?.includes('not find the table')) {
        console.warn('Notifications table not found. Please run the SQL migration.');
        return { count: 0, error: null };
      }
      throw error;
    }

    return { count: count || 0, error: null };
  } catch (error) {
    console.error('Error fetching unread count:', error);
    return { count: 0, error: error as Error };
  }
}

/**
 * Mark notification as read
 */
export async function markAsRead(notificationId: string) {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true, read_at: new Date().toISOString() })
      .eq('id', notificationId);

    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('not find the table')) {
        console.warn('Notifications table not found. Please run the SQL migration.');
        return { error: null };
      }
      throw error;
    }

    return { error: null };
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return { error: error as Error };
  }
}

/**
 * Mark all notifications as read
 */
export async function markAllAsRead(userId: string) {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true, read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('read', false);

    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('not find the table')) {
        console.warn('Notifications table not found. Please run the SQL migration.');
        return { error: null };
      }
      throw error;
    }

    return { error: null };
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    return { error: error as Error };
  }
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string) {
  try {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId);

    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('not find the table')) {
        console.warn('Notifications table not found. Please run the SQL migration.');
        return { error: null };
      }
      throw error;
    }

    return { error: null };
  } catch (error) {
    console.error('Error deleting notification:', error);
    return { error: error as Error };
  }
}

/**
 * Create a notification
 */
export async function createNotification(notification: NotificationInsert) {
  try {
    // Check if user is authenticated
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.warn('Cannot create notification: User not authenticated');
      return { data: null, error: new Error('User not authenticated') };
    }

    const { data, error } = await supabase
      .from('notifications')
      .insert(notification)
      .select()
      .single();

    if (error) {
      // Handle RLS policy violations gracefully
      if (error.code === '42501' || error.message?.includes('row-level security')) {
        console.warn('Notification creation blocked by RLS policy. This may be expected if the user does not have permission.');
        return { data: null, error: null }; // Return null error to prevent app crash
      }
      throw error;
    }

    return { data: data as Notification, error: null };
  } catch (error) {
    // Handle RLS policy violations gracefully
    const err = error as any;
    if (err?.code === '42501' || err?.message?.includes('row-level security')) {
      console.warn('Notification creation blocked by RLS policy. This may be expected if the user does not have permission.');
      return { data: null, error: null }; // Return null error to prevent app crash
    }
    console.error('Error creating notification:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Create notification for new message
 */
export async function notifyNewMessage(receiverId: string, senderId: string, conversationId: string, messagePreview: string) {
  // Create database notification
  const result = await createNotification({
    user_id: receiverId,
    type: 'message',
    title: 'New Message',
    body: messagePreview,
    data: {
      conversation_id: conversationId,
      sender_id: senderId,
    },
    read: false,
  });

  // Send push notification
  if (result.data && !result.error) {
    await sendPushNotification(
      receiverId,
      'New Message',
      messagePreview,
      {
        type: 'message',
        conversation_id: conversationId,
        sender_id: senderId,
      }
    );
  }

  return result;
}

/**
 * Create notification for new application
 */
export async function notifyNewApplication(gigCreatorId: string, applicantId: string, gigId: string, gigTitle: string) {
  return createNotification({
    user_id: gigCreatorId,
    type: 'application',
    title: 'New Application',
    body: `Someone applied to your gig: ${gigTitle}`,
    data: {
      gig_id: gigId,
      applicant_id: applicantId,
    },
    read: false,
  });
}

/**
 * Create notification for application status change
 */
export async function notifyApplicationStatus(
  applicantId: string,
  gigId: string,
  gigTitle: string,
  status: 'accepted' | 'rejected',
) {
  return createNotification({
    user_id: applicantId,
    type: 'application_status',
    title: status === 'accepted' ? 'Application Accepted!' : 'Application Not Selected',
    body: `Your application for "${gigTitle}" was ${status === 'accepted' ? 'accepted' : 'not selected'}.`,
    data: {
      gig_id: gigId,
      status,
    },
    read: false,
  });
}

/**
 * Create notification for new gig in area
 */
export async function notifyNewGig(
  userId: string,
  gigId: string,
  gigTitle: string,
  category: string,
  additionalData?: { original_price?: number; minimum_price?: number }
) {
  // Create database notification
  const result = await createNotification({
    user_id: userId,
    type: 'new_gig',
    title: 'New Gig Available',
    body: `A new ${category} gig is available: ${gigTitle}`,
    data: {
      gig_id: gigId,
      ...(additionalData || {}),
    },
    read: false,
  });

  // Send push notification
  if (result.data && !result.error) {
    await sendPushNotification(
      userId,
      'New Gig Available',
      `A new ${category} gig is available: ${gigTitle}`,
      {
        type: 'new_gig',
        gig_id: gigId,
        ...(additionalData || {}),
      }
    );
  }

  return result;
}

