-- Add user_role column to users table
-- Run this SQL in your Supabase SQL Editor

-- Check if column exists before adding
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'users' 
    AND column_name = 'user_role'
  ) THEN
    ALTER TABLE public.users 
    ADD COLUMN user_role TEXT DEFAULT 'seeker' CHECK (user_role IN ('provider', 'seeker'));
    
    -- Add comment for documentation
    COMMENT ON COLUMN public.users.user_role IS 'User role: provider (posts gigs) or seeker (looks for gigs). Users can switch roles anytime.';
  END IF;
END $$;

