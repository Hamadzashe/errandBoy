import { supabase } from '../supabase';
import { Database } from '@/types/database';

type Gig = Database['public']['Tables']['gigs']['Row'];
type GigInsert = Database['public']['Tables']['gigs']['Insert'];
type GigUpdate = Database['public']['Tables']['gigs']['Update'];

export interface GigWithCreator extends Gig {
  creator: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    rating: number;
  };
}

/**
 * Get all available gigs
 */
export async function getAvailableGigs(userLocation?: { latitude: number; longitude: number }) {
  try {
    let query = supabase
      .from('gigs')
      .select(`
        *,
        creator:users!gigs_creator_id_fkey (
          id,
          full_name,
          avatar_url,
          rating
        )
      `)
      .eq('status', 'available')
      .order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) throw error;

    // Calculate distance if user location is provided
    if (userLocation && data) {
      data.forEach(gig => {
        const location = gig.location as { latitude: number; longitude: number };
        if (location) {
          gig.distance_km = calculateDistance(
            userLocation.latitude,
            userLocation.longitude,
            location.latitude,
            location.longitude,
          );
        }
      });
    }

    return { data: data as GigWithCreator[], error: null };
  } catch (error) {
    console.error('Error fetching available gigs:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get gig by ID
 */
export async function getGigById(id: string) {
  try {
    const { data, error } = await supabase
      .from('gigs')
      .select(`
        *,
        creator:users!gigs_creator_id_fkey (
          id,
          full_name,
          avatar_url,
          rating,
          total_reviews,
          verified
        )
      `)
      .eq('id', id)
      .single();

    if (error) throw error;

    return { data: data as GigWithCreator, error: null };
  } catch (error) {
    console.error('Error fetching gig:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get gigs by creator ID
 */
export async function getGigsByCreator(creatorId: string) {
  try {
    const { data, error } = await supabase
      .from('gigs')
      .select('*')
      .eq('creator_id', creatorId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data: data as Gig[], error: null };
  } catch (error) {
    console.error('Error fetching creator gigs:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get user's gigs (as worker)
 */
export async function getUserGigs(userId: string) {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select(`
        *,
        gig:gigs!applications_gig_id_fkey (
          *,
          creator:users!gigs_creator_id_fkey (
            id,
            full_name,
            avatar_url
          )
        )
      `)
      .eq('applicant_id', userId)
      .in('status', ['accepted', 'pending'])
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data, error: null };
  } catch (error) {
    console.error('Error fetching user gigs:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Create a new gig
 */
export async function createGig(gig: GigInsert) {
  try {
    const { data, error } = await supabase
      .from('gigs')
      .insert(gig)
      .select()
      .single();

    if (error) throw error;

    return { data: data as Gig, error: null };
  } catch (error) {
    console.error('Error creating gig:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Update a gig
 */
export async function updateGig(id: string, updates: GigUpdate) {
  try {
    const { data, error } = await supabase
      .from('gigs')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    return { data: data as Gig, error: null };
  } catch (error) {
    console.error('Error updating gig:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Delete a gig
 */
export async function deleteGig(id: string) {
  try {
    const { error } = await supabase.from('gigs').delete().eq('id', id);

    if (error) throw error;

    return { error: null };
  } catch (error) {
    console.error('Error deleting gig:', error);
    return { error: error as Error };
  }
}

/**
 * Search gigs by query
 */
export async function searchGigs(
  query: string,
  filters?: {
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    professional?: boolean;
  },
) {
  try {
    let supabaseQuery = supabase
      .from('gigs')
      .select(`
        *,
        creator:users!gigs_creator_id_fkey (
          id,
          full_name,
          avatar_url,
          rating
        )
      `)
      .eq('status', 'available')
      .or(`title.ilike.%${query}%,description.ilike.%${query}%`);

    if (filters?.category) {
      supabaseQuery = supabaseQuery.eq('category', filters.category);
    }

    if (filters?.minPrice) {
      supabaseQuery = supabaseQuery.gte('price', filters.minPrice);
    }

    if (filters?.maxPrice) {
      supabaseQuery = supabaseQuery.lte('price', filters.maxPrice);
    }

    if (filters?.professional !== undefined) {
      supabaseQuery = supabaseQuery.eq('professional', filters.professional);
    }

    const { data, error } = await supabaseQuery.order('created_at', { ascending: false });

    if (error) throw error;

    return { data: data as GigWithCreator[], error: null };
  } catch (error) {
    console.error('Error searching gigs:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get gigs by category
 */
export async function getGigsByCategory(category: string) {
  try {
    const { data, error } = await supabase
      .from('gigs')
      .select(`
        *,
        creator:users!gigs_creator_id_fkey (
          id,
          full_name,
          avatar_url,
          rating
        )
      `)
      .eq('category', category)
      .eq('status', 'available')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return { data: data as GigWithCreator[], error: null };
  } catch (error) {
    console.error('Error fetching gigs by category:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Radius of the Earth in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

