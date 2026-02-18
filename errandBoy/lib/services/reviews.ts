import { supabase } from '../supabase';
import { Database } from '@/types/database';

type Review = Database['public']['Tables']['reviews']['Row'];
type ReviewInsert = Database['public']['Tables']['reviews']['Insert'];
type ReviewUpdate = Database['public']['Tables']['reviews']['Update'];

export interface ReviewWithDetails extends Review {
  reviewer: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  gig: {
    id: string;
    title: string;
    category: string;
  };
}

/**
 * Create a new review
 */
export async function createReview(review: ReviewInsert) {
  try {
    const { data, error } = await supabase
      .from('reviews')
      .insert(review)
      .select()
      .single();

    if (error) throw error;

    // Update user's rating and total_reviews
    await updateUserRating(review.reviewee_id);

    return { data: data as Review, error: null };
  } catch (error) {
    console.error('Error creating review:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get reviews for a user (as reviewee)
 */
export async function getUserReviews(userId: string) {
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select(`
        *,
        reviewer:users!reviews_reviewer_id_fkey (
          id,
          full_name,
          avatar_url
        ),
        gig:gigs!reviews_gig_id_fkey (
          id,
          title,
          category
        )
      `)
      .eq('reviewee_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data: data as ReviewWithDetails[], error: null };
  } catch (error) {
    console.error('Error fetching user reviews:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get reviews written by a user (as reviewer)
 */
export async function getReviewsByUser(userId: string) {
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select(`
        *,
        reviewee:users!reviews_reviewee_id_fkey (
          id,
          full_name,
          avatar_url
        ),
        gig:gigs!reviews_gig_id_fkey (
          id,
          title,
          category
        )
      `)
      .eq('reviewer_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data: data as any[], error: null };
  } catch (error) {
    console.error('Error fetching reviews by user:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get reviews for a specific gig
 */
export async function getGigReviews(gigId: string) {
  try {
    const { data, error } = await supabase
      .from('reviews')
      .select(`
        *,
        reviewer:users!reviews_reviewer_id_fkey (
          id,
          full_name,
          avatar_url
        )
      `)
      .eq('gig_id', gigId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data: data as ReviewWithDetails[], error: null };
  } catch (error) {
    console.error('Error fetching gig reviews:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Check if user can review a gig (gig must be completed and user must have been involved)
 */
export async function canUserReviewGig(userId: string, gigId: string) {
  try {
    // Check if user already reviewed this gig
    const { data: existingReview } = await supabase
      .from('reviews')
      .select('id')
      .eq('gig_id', gigId)
      .eq('reviewer_id', userId)
      .single();

    if (existingReview) {
      return { canReview: false, reason: 'You have already reviewed this gig' };
    }

    // Check if gig is completed
    const { data: gig } = await supabase
      .from('gigs')
      .select('status, creator_id')
      .eq('id', gigId)
      .single();

    if (!gig || gig.status !== 'completed') {
      return { canReview: false, reason: 'Gig must be completed before reviewing' };
    }

    // Check if user was involved (either creator or accepted/completed applicant)
    const { data: application } = await supabase
      .from('applications')
      .select('id')
      .eq('gig_id', gigId)
      .eq('applicant_id', userId)
      .in('status', ['accepted', 'completed', 'awaiting_completion'])
      .single();

    const isCreator = gig.creator_id === userId;
    const isApplicant = !!application;

    if (!isCreator && !isApplicant) {
      return { canReview: false, reason: 'You must be involved in this gig to review' };
    }

    return { canReview: true, reason: null };
  } catch (error) {
    console.error('Error checking review eligibility:', error);
    return { canReview: false, reason: 'Error checking eligibility' };
  }
}

/**
 * Update user's average rating and total reviews count
 */
async function updateUserRating(userId: string) {
  try {
    // Get all reviews for this user
    const { data: reviews, error } = await supabase
      .from('reviews')
      .select('rating')
      .eq('reviewee_id', userId);

    if (error) throw error;

    if (!reviews || reviews.length === 0) {
      // No reviews, set to default
      await supabase
        .from('users')
        .update({
          rating: 0,
          total_reviews: 0,
        })
        .eq('id', userId);
      return;
    }

    // Calculate average rating
    const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);
    const averageRating = totalRating / reviews.length;

    // Update user profile
    await supabase
      .from('users')
      .update({
        rating: Number(averageRating.toFixed(2)),
        total_reviews: reviews.length,
      })
      .eq('id', userId);
  } catch (error) {
    console.error('Error updating user rating:', error);
  }
}

/**
 * Update an existing review
 */
export async function updateReview(reviewId: string, updates: ReviewUpdate) {
  try {
    const { data, error } = await supabase
      .from('reviews')
      .update(updates)
      .eq('id', reviewId)
      .select()
      .single();

    if (error) throw error;

    // Update user rating if rating changed
    if (updates.rating) {
      const { data: review } = await supabase
        .from('reviews')
        .select('reviewee_id')
        .eq('id', reviewId)
        .single();

      if (review) {
        await updateUserRating(review.reviewee_id);
      }
    }

    return { data: data as Review, error: null };
  } catch (error) {
    console.error('Error updating review:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Delete a review
 */
export async function deleteReview(reviewId: string) {
  try {
    // Get reviewee_id before deleting
    const { data: review } = await supabase
      .from('reviews')
      .select('reviewee_id')
      .eq('id', reviewId)
      .single();

    const { error } = await supabase.from('reviews').delete().eq('id', reviewId);

    if (error) throw error;

    // Update user rating after deletion
    if (review) {
      await updateUserRating(review.reviewee_id);
    }

    return { error: null };
  } catch (error) {
    console.error('Error deleting review:', error);
    return { error: error as Error };
  }
}

