# Push Notifications Setup Guide

## Overview
Push notifications have been implemented for the errandBoy app. Users will now receive push notifications when:
1. A new gig matches their skills/interests
2. A new message is sent to them

## What Was Implemented

### 1. Installed Dependencies
- `expo-notifications` package has been installed

### 2. Created Push Notification Service
- **File**: `lib/services/push-notifications.ts`
- Functions:
  - `registerForPushNotificationsAsync()` - Registers device for push notifications and saves token
  - `sendPushNotification()` - Sends push notification to a user
  - `scheduleLocalNotification()` - Schedules local notifications
  - Permission helpers

### 3. Updated Notification Context
- **File**: `contexts/NotificationContext.tsx`
- Automatically registers for push notifications when user logs in
- Handles incoming push notifications and displays them appropriately
- Shows gig popup for new gig notifications

### 4. Updated Notification Service
- **File**: `lib/services/notifications.ts`
- `notifyNewMessage()` - Now sends push notifications when messages are sent
- `notifyNewGig()` - Now sends push notifications when new gigs match user skills

### 5. Updated App Configuration
- **File**: `app.json`
- Added `expo-notifications` plugin
- Added notification permissions for iOS and Android

## Database Migration Required

### Step 1: Add push_token Column
Run the SQL migration in your Supabase SQL Editor:

**File**: `lib/supabase/add_push_token.sql`

```sql
-- Add push_token column to users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'users' 
    AND column_name = 'push_token'
  ) THEN
    ALTER TABLE public.users 
    ADD COLUMN push_token TEXT;
    
    CREATE INDEX IF NOT EXISTS idx_users_push_token ON public.users(push_token) WHERE push_token IS NOT NULL;
    
    COMMENT ON COLUMN public.users.push_token IS 'Expo push notification token for sending push notifications to the user';
  END IF;
END $$;
```

## How It Works

### Registration Flow
1. When a user logs in, `NotificationContext` calls `registerForPushNotificationsAsync()`
2. The function requests notification permissions from the device
3. If granted, it gets an Expo push token
4. The token is saved to the user's profile in the database

### Sending Notifications

#### For New Gigs
1. When a new gig is created, `NotificationContext` checks if it matches user skills
2. If it matches, `notifyNewGig()` is called
3. A database notification is created
4. A push notification is sent to the user's device

#### For New Messages
1. When a message is sent, `sendMessage()` calls `notifyNewMessage()`
2. A database notification is created
3. A push notification is sent to the receiver's device

### Notification Display
- **New Gig Notifications**: Show as popup (GigPopup component) with accept/decline options
- **Message Notifications**: Show as standard push notification that can be tapped to open the conversation

## Testing

### Test Push Notifications
1. Make sure you've run the database migration
2. Log in to the app
3. Grant notification permissions when prompted
4. Create a new gig that matches another user's skills
5. The user should receive a push notification

### Test Message Notifications
1. Send a message to another user
2. The receiver should receive a push notification

## Troubleshooting

### Not Receiving Notifications
1. **Check Permissions**: Make sure notification permissions are granted
2. **Check Push Token**: Verify the user has a `push_token` in the database
3. **Check Preferences**: Verify `preferences.push_notifications` is `true` for the user
4. **Check Console**: Look for error messages in the console

### Common Issues
- **"No push token found"**: User hasn't registered for push notifications yet. They need to log in and grant permissions.
- **"Push notifications disabled"**: User has disabled push notifications in their preferences.
- **Notifications not showing**: Check if the app is in the foreground (notifications may be handled differently)

## Next Steps

1. **Run the SQL migration** to add the `push_token` column
2. **Test on a physical device** (push notifications don't work in simulators/emulators)
3. **Configure Expo Project ID** (if needed) - Set `EXPO_PUBLIC_PROJECT_ID` environment variable
4. **Test end-to-end** by creating gigs and sending messages

## Notes

- Push notifications require a physical device (iOS/Android) - they won't work in simulators
- **Push notifications don't work in Expo Go** - you must use a development build
- The Expo Push Notification service is used for sending notifications
- Notifications respect user preferences (can be disabled in settings)
- Push tokens are automatically updated when the app is opened

## For Development Builds

If you're creating a development build, you'll need to add the expo-notifications plugin back to `app.json`:

```json
[
  "expo-notifications",
  {
    "icon": "./assets/images/icon.png",
    "color": "#00FF00",
    "sounds": ["./assets/sounds/notification.wav"]
  }
]
```

This plugin is currently commented out to avoid warnings in Expo Go, but it's required for development builds.

