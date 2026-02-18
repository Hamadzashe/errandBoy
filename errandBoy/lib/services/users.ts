import { supabase } from '../supabase';
import { Database } from '@/types/database';

type User = Database['public']['Tables']['users']['Row'];
type UserInsert = Database['public']['Tables']['users']['Insert'];
type UserUpdate = Database['public']['Tables']['users']['Update'];

/**
 * Get user profile by ID
 */
export async function getUserProfile(userId: string) {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) throw error;

    return { data: data as User, error: null };
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Create user profile (called after auth signup)
 */
export async function createUserProfile(user: UserInsert) {
  try {
    const { data, error } = await supabase
      .from('users')
      .insert(user)
      .select()
      .single();

    if (error) throw error;

    return { data: data as User, error: null };
  } catch (error) {
    console.error('Error creating user profile:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Update user profile
 */
export async function updateUserProfile(userId: string, updates: UserUpdate) {
  try {
    // Filter out user_role if column doesn't exist (graceful degradation)
    const filteredUpdates: any = { ...updates };
    
    // Check if user_role is being updated and handle gracefully
    if ('user_role' in filteredUpdates) {
      // Try to update, but don't fail if column doesn't exist
      try {
        const { data, error } = await supabase
          .from('users')
          .update(filteredUpdates)
          .eq('id', userId)
          .select()
          .single();

        if (error) {
          // If error is about missing column, remove it and retry
          if (error.code === 'PGRST204' && error.message?.includes('user_role')) {
            // Silently skip user_role update if column doesn't exist
            // This is expected if the migration hasn't been run yet
            const { user_role, ...updatesWithoutRole } = filteredUpdates;
            
            // Only proceed if there are other updates to make
            if (Object.keys(updatesWithoutRole).length === 0) {
              return { data: null, error: null };
            }
            
            const { data: retryData, error: retryError } = await supabase
              .from('users')
              .update(updatesWithoutRole)
              .eq('id', userId)
              .select()
              .maybeSingle();
            
            if (retryError) throw retryError;
            if (!retryData) {
              // User profile might not exist - this is okay, return gracefully
              return { data: null, error: null };
            }
            return { data: retryData as User, error: null };
          }
          throw error;
        }

        return { data: data as User, error: null };
      } catch (err: any) {
        // If it's a column error, try without user_role
        if (err.code === 'PGRST204' && err.message?.includes('user_role')) {
          // Silently skip user_role update if column doesn't exist
          // This is expected if the migration hasn't been run yet
          const { user_role, ...updatesWithoutRole } = filteredUpdates;
          
          // Only proceed if there are other updates to make
          if (Object.keys(updatesWithoutRole).length === 0) {
            return { data: null, error: null };
          }
          
          const { data: retryData, error: retryError } = await supabase
            .from('users')
            .update(updatesWithoutRole)
            .eq('id', userId)
            .select()
            .maybeSingle();
          
          if (retryError) throw retryError;
          if (!retryData) {
            // User profile might not exist - this is okay, return gracefully
            return { data: null, error: null };
          }
          return { data: retryData as User, error: null };
        }
        throw err;
      }
    }

    const { data, error } = await supabase
      .from('users')
      .update(filteredUpdates)
      .eq('id', userId)
      .select()
      .maybeSingle();

    if (error) throw error;

    // If no rows were updated, the user might not exist
    // This is okay - return null data without error (caller can handle it)
    if (!data) {
      return { data: null, error: null };
    }

    return { data: data as User, error: null };
  } catch (error) {
    console.error('Error updating user profile:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get current authenticated user profile
 */
export async function getCurrentUserProfile() {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error('User not authenticated');
    }

    return getUserProfile(user.id);
  } catch (error) {
    console.error('Error fetching current user profile:', error);
    return { data: null, error: error as Error };
  }
}

