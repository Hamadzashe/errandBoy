-- Add push_token column to users table
-- Run this SQL in your Supabase SQL Editor

-- Check if column exists before adding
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
    
    -- Add index for faster lookups
    CREATE INDEX IF NOT EXISTS idx_users_push_token ON public.users(push_token) WHERE push_token IS NOT NULL;
    
    -- Add comment for documentation
    COMMENT ON COLUMN public.users.push_token IS 'Expo push notification token for sending push notifications to the user';
  END IF;
END $$;





