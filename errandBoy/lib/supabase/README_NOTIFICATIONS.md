# Notifications Table Setup

The notifications table is required for the notifications feature to work. Follow these steps to create it in your Supabase database:

## Steps to Create Notifications Table

1. **Open Supabase Dashboard**
   - Go to your Supabase project dashboard
   - Navigate to the SQL Editor

2. **Run the Migration SQL**
   - Copy the contents of `create_notifications_table.sql`
   - Paste it into the SQL Editor
   - Click "Run" to execute the SQL

3. **Verify the Table**
   - Go to the Table Editor in Supabase
   - You should see the `notifications` table with the following columns:
     - `id` (UUID, Primary Key)
     - `user_id` (UUID, Foreign Key to users)
     - `type` (TEXT)
     - `title` (TEXT)
     - `body` (TEXT)
     - `data` (JSONB)
     - `read` (BOOLEAN)
     - `read_at` (TIMESTAMP)
     - `created_at` (TIMESTAMP)

4. **Check Row Level Security**
   - The table should have RLS enabled
   - Three policies should be created:
     - Users can view own notifications
     - Users can update own notifications
     - System can create notifications

## Alternative: Run Full Schema

If you haven't run the full schema yet, you can run `schema.sql` which includes the notifications table along with all other tables.

## Troubleshooting

If you see errors like "Could not find the table 'public.notifications'", it means the table hasn't been created yet. Run the SQL migration file to fix this.

