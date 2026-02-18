-- Add completion status and photo proof to applications table
-- Run this SQL in your Supabase SQL Editor

-- First, update the status constraint to include new completion statuses
DO $$
BEGIN
  -- Drop the existing constraint if it exists
  ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_status_check;
  
  -- Add new constraint with completion statuses
  ALTER TABLE public.applications
  ADD CONSTRAINT applications_status_check 
  CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn', 'in_progress', 'awaiting_completion', 'completed'));
END $$;

-- Add completion_proof column (stores photo URL)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'applications'
    AND column_name = 'completion_proof'
  ) THEN
    ALTER TABLE public.applications
    ADD COLUMN completion_proof TEXT;
  END IF;
END $$;

-- Add completed_at timestamp
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'applications'
    AND column_name = 'completed_at'
  ) THEN
    ALTER TABLE public.applications
    ADD COLUMN completed_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Add provider_confirmed_at timestamp (when provider confirms completion)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'applications'
    AND column_name = 'provider_confirmed_at'
  ) THEN
    ALTER TABLE public.applications
    ADD COLUMN provider_confirmed_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

