import { supabase } from '../supabase';
import { Database } from '@/types/database';

type Application = Database['public']['Tables']['applications']['Row'];
type Gig = Database['public']['Tables']['gigs']['Row'];

export interface EarningsData {
  totalEarned: number;
  pendingEarnings: number;
  availableBalance: number;
  thisMonth: number;
  thisWeek: number;
  transactions: Transaction[];
}

export interface Transaction {
  id: string;
  type: 'earned' | 'pending' | 'withdrawn';
  amount: number;
  description: string;
  gigTitle: string;
  gigId: string;
  date: string;
  status: 'completed' | 'pending' | 'processing';
}

/**
 * Get earnings data for a user
 */
export async function getUserEarnings(userId: string): Promise<{ data: EarningsData | null; error: Error | null }> {
  try {
    // Get user profile for total_earned
    const { data: userProfile, error: userError } = await supabase
      .from('users')
      .select('total_earned')
      .eq('id', userId)
      .single();

    if (userError) throw userError;

    // Get completed gigs where user was the worker (applicant)
    const { data: completedApplications, error: appsError } = await supabase
      .from('applications')
      .select(`
        *,
        gig:gigs!applications_gig_id_fkey (
          id,
          title,
          price,
          status,
          created_at,
          updated_at
        )
      `)
      .eq('applicant_id', userId)
      .eq('status', 'accepted')
      .order('updated_at', { ascending: false });

    if (appsError) throw appsError;

    // Get pending applications (accepted but gig not completed)
    const { data: pendingApplications, error: pendingError } = await supabase
      .from('applications')
      .select(`
        *,
        gig:gigs!applications_gig_id_fkey (
          id,
          title,
          price,
          status,
          created_at,
          updated_at
        )
      `)
      .eq('applicant_id', userId)
      .eq('status', 'accepted')
      .order('updated_at', { ascending: false });

    if (pendingError) throw pendingError;

    // Calculate earnings
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());

    let totalEarned = userProfile?.total_earned || 0;
    let pendingEarnings = 0;
    let thisMonth = 0;
    let thisWeek = 0;
    const transactions: Transaction[] = [];

    // Process completed gigs
    if (completedApplications) {
      completedApplications.forEach((app: any) => {
        const gig = app.gig as Gig;
        if (gig && gig.status === 'completed') {
          const amount = app.proposed_price || gig.price;
          const transactionDate = new Date(gig.updated_at || gig.created_at);

          transactions.push({
            id: app.id,
            type: 'earned',
            amount: Number(amount),
            description: `Completed: ${gig.title}`,
            gigTitle: gig.title,
            gigId: gig.id,
            date: gig.updated_at || gig.created_at,
            status: 'completed',
          });

          if (transactionDate >= startOfMonth) {
            thisMonth += Number(amount);
          }
          if (transactionDate >= startOfWeek) {
            thisWeek += Number(amount);
          }
        }
      });
    }

    // Process pending gigs
    if (pendingApplications) {
      pendingApplications.forEach((app: any) => {
        const gig = app.gig as Gig;
        if (gig && gig.status !== 'completed') {
          const amount = app.proposed_price || gig.price;
          pendingEarnings += Number(amount);

          transactions.push({
            id: app.id,
            type: 'pending',
            amount: Number(amount),
            description: `Pending: ${gig.title}`,
            gigTitle: gig.title,
            gigId: gig.id,
            date: app.updated_at || app.created_at,
            status: 'pending',
          });
        }
      });
    }

    // Sort transactions by date (newest first)
    transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const earningsData: EarningsData = {
      totalEarned: Number(totalEarned),
      pendingEarnings,
      availableBalance: Number(totalEarned),
      thisMonth,
      thisWeek,
      transactions: transactions.slice(0, 50), // Limit to 50 most recent
    };

    return { data: earningsData, error: null };
  } catch (error) {
    console.error('Error fetching user earnings:', error);
    return { data: null, error: error as Error };
  }
}

/**
 * Get earnings summary (quick stats)
 */
export async function getEarningsSummary(userId: string) {
  try {
    const { data, error } = await getUserEarnings(userId);
    if (error) throw error;

    return {
      data: data
        ? {
            totalEarned: data.totalEarned,
            pendingEarnings: data.pendingEarnings,
            thisMonth: data.thisMonth,
            thisWeek: data.thisWeek,
          }
        : null,
      error: null,
    };
  } catch (error) {
    return { data: null, error: error as Error };
  }
}

