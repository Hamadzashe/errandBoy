# Supabase Setup Guide for errandBoy

## Step 1: Create a Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Sign up or log in
3. Click "New Project"
4. Fill in your project details:
   - Name: errandBoy
   - Database Password: (choose a strong password)
   - Region: (choose closest to your users)
5. Wait for the project to be created (takes ~2 minutes)

## Step 2: Get Your API Keys

1. In your Supabase project dashboard, go to **Settings** → **API**
2. Copy the following:
   - **Project URL** (under "Project URL")
   - **anon/public key** (under "Project API keys")

## Step 3: Configure the App

### Option A: Using app.json (Recommended for Expo)

Edit `app.json` and add your Supabase credentials:

```json
{
  "expo": {
    "extra": {
      "supabaseUrl": "YOUR_SUPABASE_PROJECT_URL",
      "supabaseAnonKey": "YOUR_SUPABASE_ANON_KEY"
    }
  }
}
```

### Option B: Using Environment Variables

Create a `.env` file in the root directory:

```
EXPO_PUBLIC_SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

**Note:** Never commit your `.env` file to version control. Add it to `.gitignore`.

## Step 4: Run the Database Schema

1. In your Supabase dashboard, go to **SQL Editor**
2. Click **New Query**
3. Copy and paste the entire contents of `lib/supabase/schema.sql`
4. Click **Run** (or press Ctrl+Enter)
5. Verify that all tables were created successfully

## Step 5: Set Up Storage (Optional - for images)

1. Go to **Storage** in your Supabase dashboard
2. Create buckets:
   - `avatars` (for user profile pictures)
   - `gig-images` (for gig photos)
3. Set policies:
   - Public read access for avatars and gig images
   - Authenticated users can upload to their own folders

## Step 6: Test the Connection

The app will automatically connect to Supabase when you start it. Check the console for any connection errors.

## Security Notes

- The `anon` key is safe to use in client-side code
- Row Level Security (RLS) is enabled on all tables
- Users can only access/modify their own data
- Never expose your `service_role` key in client-side code

## Next Steps

After setup, you can:
1. Test authentication
2. Create test users
3. Add sample gigs
4. Test the API endpoints

For more information, visit the [Supabase Documentation](https://supabase.com/docs).

