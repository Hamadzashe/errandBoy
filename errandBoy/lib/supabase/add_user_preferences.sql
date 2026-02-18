-- Add preferences column to users table
-- Run this SQL in your Supabase SQL Editor

-- Check if column exists before adding
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'users' 
    AND column_name = 'preferences'
  ) THEN
    ALTER TABLE public.users 
    ADD COLUMN preferences JSONB DEFAULT '{"push_notifications": true, "email_notifications": true}'::jsonb;
  END IF;
END $$;

