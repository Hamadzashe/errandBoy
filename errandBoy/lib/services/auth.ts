import { supabase } from '../supabase';
import { createUserProfile } from './users';

export interface SignUpData {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}

export interface SignInData {
  email: string;
  password: string;
}

/**
 * Helper to extract error message from Supabase errors
 */
function getErrorMessage(error: any): string {
  if (error?.message) return error.message;
  if (typeof error === 'string') return error;
  if (error?.error?.message) return error.error.message;
  return 'An unexpected error occurred';
}

/**
 * Sign up a new user
 */
export async function signUp(data: SignUpData) {
  try {
    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
    });

    if (authError) {
      const errorMessage = getErrorMessage(authError);
      return { data: null, error: new Error(errorMessage) };
    }
    
    if (!authData.user) {
      return { data: null, error: new Error('Failed to create user') };
    }

    // Create user profile
    const { error: profileError } = await createUserProfile({
      id: authData.user.id,
      email: data.email,
      full_name: data.fullName,
      phone: data.phone || null,
      rating: 0,
      total_reviews: 0,
      completed_gigs: 0,
      total_earned: 0,
      verified: false,
    });

    if (profileError) {
      const errorMessage = getErrorMessage(profileError);
      return { data: null, error: new Error(errorMessage) };
    }

    return { data: authData, error: null };
  } catch (error) {
    console.error('Error signing up:', error);
    const errorMessage = getErrorMessage(error);
    return { data: null, error: new Error(errorMessage) };
  }
}

/**
 * Sign in an existing user
 */
export async function signIn(data: SignInData) {
  try {
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error) {
      const errorMessage = getErrorMessage(error);
      return { data: null, error: new Error(errorMessage) };
    }

    return { data: authData, error: null };
  } catch (error) {
    console.error('Error signing in:', error);
    const errorMessage = getErrorMessage(error);
    return { data: null, error: new Error(errorMessage) };
  }
}

/**
 * Sign out current user
 */
export async function signOut() {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return { error: null };
  } catch (error) {
    console.error('Error signing out:', error);
    return { error: error as Error };
  }
}

/**
 * Get current session
 */
export async function getSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

/**
 * Get current user
 */
export async function getCurrentUser() {
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

/**
 * Reset password
 */
export async function resetPassword(email: string) {
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'errandboy://reset-password',
    });
    if (error) {
      const errorMessage = getErrorMessage(error);
      return { error: new Error(errorMessage) };
    }
    return { error: null };
  } catch (error) {
    console.error('Error resetting password:', error);
    const errorMessage = getErrorMessage(error);
    return { error: new Error(errorMessage) };
  }
}

/**
 * Update password
 */
export async function updatePassword(newPassword: string) {
  try {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      const errorMessage = getErrorMessage(error);
      return { error: new Error(errorMessage) };
    }
    return { error: null };
  } catch (error) {
    console.error('Error updating password:', error);
    const errorMessage = getErrorMessage(error);
    return { error: new Error(errorMessage) };
  }
}

