import { supabase } from '../supabase';
import { updateGig } from './gigs';
import { updateApplication } from './applications';
import { notifyApplicationStatus } from './notifications';

export type CompletionStatus = 'in_progress' | 'awaiting_completion' | 'completed';

/**
 * Mark application as in progress (worker starts the job)
 */
export async function markJobInProgress(applicationId: string, gigId: string) {
  try {
    // Update application status
    const { error: appError } = await updateApplication(applicationId, {
      status: 'in_progress' as any,
    });

    if (appError) throw appError;

    // Update gig status
    const { error: gigError } = await updateGig(gigId, {
      status: 'in_progress' as any,
    });

    if (gigError) throw gigError;

    return { error: null };
  } catch (error) {
    console.error('Error marking job as in progress:', error);
    return { error: error as Error };
  }
}

/**
 * Submit completion proof (photo) - Worker marks job as complete with proof
 */
export async function submitCompletionProof(
  applicationId: string,
  gigId: string,
  photoUrl: string,
) {
  try {
    // Update application with proof and status
    const { error: appError } = await updateApplication(applicationId, {
      status: 'awaiting_completion' as any,
      completion_proof: photoUrl as any,
      completed_at: new Date().toISOString() as any,
    });

    if (appError) throw appError;

    // Update gig status
    const { error: gigError } = await updateGig(gigId, {
      status: 'awaiting_completion' as any,
    });

    if (gigError) throw gigError;

    // Get application details for notification
    const { data: application } = await supabase
      .from('applications')
      .select(`
        gig:gigs!applications_gig_id_fkey (
          id,
          title,
          creator_id
        )
      `)
      .eq('id', applicationId)
      .single();

    if (application && (application as any).gig) {
      const gig = (application as any).gig;
      // Notify provider that worker has submitted completion proof
      await notifyApplicationStatus(
        gig.creator_id,
        gigId,
        gig.title || 'Gig',
        'accepted', // Reuse this notification type, or create a new one
      );
    }

    return { error: null };
  } catch (error) {
    console.error('Error submitting completion proof:', error);
    return { error: error as Error };
  }
}

/**
 * Confirm completion - Provider confirms job is complete after reviewing proof
 */
export async function confirmJobCompletion(applicationId: string, gigId: string) {
  try {
    // Update application status to completed
    const { error: appError } = await updateApplication(applicationId, {
      status: 'completed' as any,
      provider_confirmed_at: new Date().toISOString() as any,
    });

    if (appError) throw appError;

    // Update gig status to completed
    const { error: gigError } = await updateGig(gigId, {
      status: 'completed' as any,
    });

    if (gigError) throw gigError;

    // Get application details for updating user stats
    const { data: application } = await supabase
      .from('applications')
      .select(`
        applicant_id,
        proposed_price,
        gig:gigs!applications_gig_id_fkey (
          id,
          title,
          price,
          creator_id
        )
      `)
      .eq('id', applicationId)
      .single();

    if (application) {
      const app = application as any;
      const finalPrice = app.proposed_price || (app.gig?.price || 0);

      // Update worker's earnings and completed gigs count
      const { data: workerProfile } = await supabase
        .from('users')
        .select('total_earned, completed_gigs')
        .eq('id', app.applicant_id)
        .single();

      if (workerProfile) {
        await supabase
          .from('users')
          .update({
            total_earned: (workerProfile.total_earned || 0) + parseFloat(String(finalPrice)),
            completed_gigs: (workerProfile.completed_gigs || 0) + 1,
            updated_at: new Date().toISOString(),
          })
          .eq('id', app.applicant_id);
      }

      // Notify worker that completion was confirmed
      if (app.gig) {
        await notifyApplicationStatus(
          app.applicant_id,
          gigId,
          app.gig.title || 'Gig',
          'accepted', // Completion confirmed
        );
      }
    }

    return { error: null };
  } catch (error) {
    console.error('Error confirming job completion:', error);
    return { error: error as Error };
  }
}

/**
 * Get completion proof for an application
 */
export async function getCompletionProof(applicationId: string) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select('completion_proof, completed_at, status')
      .eq('id', applicationId)
      .single();

    if (error) throw error;

    return { data, error: null };
  } catch (error) {
    console.error('Error fetching completion proof:', error);
    return { data: null, error: error as Error };
  }
}

