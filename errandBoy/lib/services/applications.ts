import { supabase } from '../supabase';
import { Database } from '@/types/database';
import { notifyNewApplication, notifyApplicationStatus } from './notifications';

type Application = Database['public']['Tables']['applications']['Row'];
type ApplicationInsert = Database['public']['Tables']['applications']['Insert'];
type ApplicationUpdate = Database['public']['Tables']['applications']['Update'];

export interface ApplicationWithGig extends Application {
  gig: {
    id: string;
    title: string;
    price: number;
    category: string;
    creator_id: string;
  };
  applicant: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  };
}

/**
 * Apply to a gig
 */
export async function applyToGig(application: ApplicationInsert) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .insert(application)
      .select(`
        *,
        gig:gigs!applications_gig_id_fkey (
          id,
          title,
          creator_id
        )
      `)
      .single();

    if (error) throw error;

    // Create notification for gig creator
    if (data && (data as any).gig) {
      const gig = (data as any).gig;
      await notifyNewApplication(
        gig.creator_id,
        application.applicant_id,
        application.gig_id,
        gig.title || 'Gig',
      );
    }

    return { data: data as Application, error: null };
  } catch (error) {
    console.error('Error applying to gig:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get applications for a gig
 */
export async function getGigApplications(gigId: string) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select(`
        *,
        applicant:users!applications_applicant_id_fkey (
          id,
          full_name,
          avatar_url,
          rating,
          total_reviews,
          completed_gigs
        )
      `)
      .eq('gig_id', gigId)
      .in('status', ['pending', 'accepted']) // Show both pending and accepted applications
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data, error: null };
  } catch (error) {
    console.error('Error fetching gig applications:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get user's applications
 */
export async function getUserApplications(userId: string) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select(`
        *,
        gig:gigs!applications_gig_id_fkey (
          id,
          title,
          price,
          category,
          status,
          creator_id
        )
      `)
      .eq('applicant_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data: data as ApplicationWithGig[], error: null };
  } catch (error) {
    console.error('Error fetching user applications:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Accept an application
 */
export async function acceptApplication(applicationId: string, gigId: string) {
  try {
    // Start a transaction-like operation
    // Update application status
    const { error: appError } = await supabase
      .from('applications')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', applicationId);

    if (appError) throw appError;

    // Reject all other applications for this gig
    const { error: rejectError } = await supabase
      .from('applications')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('gig_id', gigId)
      .neq('id', applicationId)
      .eq('status', 'pending');

    if (rejectError) throw rejectError;

    // Update gig status to accepted
    const { error: gigError } = await supabase
      .from('gigs')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', gigId);

    if (gigError) throw gigError;

    // Get application and gig details for notification
    const { data: applicationData } = await supabase
      .from('applications')
      .select(`
        applicant_id,
        gig:gigs!applications_gig_id_fkey (
          id,
          title
        )
      `)
      .eq('id', applicationId)
      .single();

    if (applicationData && (applicationData as any).gig) {
      const gig = (applicationData as any).gig;
      // Notify applicant
      await notifyApplicationStatus(
        (applicationData as any).applicant_id,
        gigId,
        gig.title || 'Gig',
        'accepted',
      );
    }

    return { error: null };
  } catch (error) {
    console.error('Error accepting application:', error);
    return { error: error as Error };
  }
}

/**
 * Reject an application
 */
export async function rejectApplication(applicationId: string) {
  try {
    // Get application details before updating
    const { data: applicationData } = await supabase
      .from('applications')
      .select(`
        applicant_id,
        gig_id,
        gig:gigs!applications_gig_id_fkey (
          id,
          title
        )
      `)
      .eq('id', applicationId)
      .single();

    const { error } = await supabase
      .from('applications')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', applicationId);

    if (error) throw error;

    // Notify applicant
    if (applicationData && (applicationData as any).gig) {
      const gig = (applicationData as any).gig;
      await notifyApplicationStatus(
        (applicationData as any).applicant_id,
        (applicationData as any).gig_id,
        gig.title || 'Gig',
        'rejected',
      );
    }

    return { error: null };
  } catch (error) {
    console.error('Error rejecting application:', error);
    return { error: error as Error };
  }
}

/**
 * Withdraw an application
 */
export async function withdrawApplication(applicationId: string) {
  try {
    const { error } = await supabase
      .from('applications')
      .update({ status: 'withdrawn', updated_at: new Date().toISOString() })
      .eq('id', applicationId);

    if (error) throw error;

    return { error: null };
  } catch (error) {
    console.error('Error withdrawing application:', error);
    return { error: error as Error };
  }
}

/**
 * Update application (e.g., counter-offer)
 */
export async function updateApplication(applicationId: string, updates: ApplicationUpdate) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', applicationId)
      .select()
      .single();

    if (error) throw error;

    return { data: data as Application, error: null };
  } catch (error) {
    console.error('Error updating application:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Check if user has an accepted application for a gig
 */
export async function getUserAcceptedApplication(gigId: string, userId: string) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select('*')
      .eq('gig_id', gigId)
      .eq('applicant_id', userId)
      .eq('status', 'accepted')
      .maybeSingle();

    if (error) throw error;

    return { data: data as Application | null, error: null };
  } catch (error) {
    console.error('Error checking accepted application:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get accepted application for a gig (for provider to see who was accepted)
 */
export async function getAcceptedApplicationForGig(gigId: string) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select(`
        *,
        applicant:users!applications_applicant_id_fkey (
          id,
          full_name,
          avatar_url,
          phone
        )
      `)
      .eq('gig_id', gigId)
      .eq('status', 'accepted')
      .maybeSingle();

    if (error) throw error;

    return { data, error: null };
  } catch (error) {
    console.error('Error fetching accepted application:', error);
    return { data: null, error: error as Error };
  }
}

