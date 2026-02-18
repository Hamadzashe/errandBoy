import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/hooks/use-auth';
import { getUserProfile } from '@/lib/services/users';
import { getGigsByCreator } from '@/lib/services/gigs';
import { supabase } from '@/lib/supabase';

export default function ProfileScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [completedGigs, setCompletedGigs] = useState(0);

  useEffect(() => {
    if (user) {
      loadProfile();
    } else {
      setLoading(false);
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Load user profile
      const { data: profileData, error: profileError } = await getUserProfile(user.id);
      if (profileData && !profileError) {
        setProfile(profileData);
      }

      // Load completed gigs count
      const { data: gigsData } = await getGigsByCreator(user.id);
      if (gigsData) {
        const completed = gigsData.filter((g: any) => g.status === 'completed').length;
        setCompletedGigs(completed);
      }

      // Load reviews
      const { data: reviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select(`
          *,
          reviewer:users!reviews_reviewer_id_fkey (
            id,
            full_name
          )
        `)
        .eq('reviewee_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (reviewsData && !reviewsError) {
        setReviews(reviewsData);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>Please log in to view your profile</Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.push('/auth/login')}>
          <Text style={styles.primaryLabel}>Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  const initials = profile?.full_name
    ? profile.full_name
        .split(' ')
        .map((n: string) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : user?.email?.[0].toUpperCase() || 'U';

  const skills = profile?.bio
    ? profile.bio.split(',').map((s: string) => s.trim()).filter(Boolean)
    : ['Cleaning', 'Home Repairs', 'Professional Marketing', 'Customer Service', 'Logistics'];

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <View style={styles.profileHeader}>
          <View style={styles.profileAvatar}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
          <View>
            <Text style={styles.profileName}>
              {profile?.full_name || user?.email || 'User'}
            </Text>
            <Text style={styles.profileLocation}>
              <Ionicons name="location" size={14} color={BrandColors.white} />{' '}
              {profile?.location || 'Location not set'}
            </Text>
          </View>
          <TouchableOpacity style={styles.editButton} onPress={() => router.push('/settings')}>
            <Ionicons name="create-outline" size={20} color={BrandColors.white} />
          </TouchableOpacity>
        </View>
        <View style={styles.profileStats}>
          <Stat label="Completed" value={String(completedGigs)} />
          <Stat
            label="Rating"
            value={profile?.rating ? profile.rating.toFixed(1) : '0.0'}
          />
          <Stat label="Reviews" value={String(profile?.total_reviews || 0)} />
        </View>
      </LinearGradient>

      <View style={[styles.content, { backgroundColor: palette.background }]}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.aboutText}>
            {profile?.bio || 'No bio available. Add a bio to tell others about yourself.'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Skills & Services</Text>
          <View style={styles.skillWrap}>
            {skills.map(skill => (
              <View key={skill} style={styles.skillTag}>
                <Text style={styles.skillLabel}>{skill}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Verification</Text>
          <View style={styles.verificationRow}>
            {profile?.verified && (
              <VerificationItem icon="shield-checkmark" label="Identity Verified" />
            )}
            {profile?.verified && (
              <VerificationItem icon="id-card" label="Professional Badge" />
            )}
          </View>
          <View style={styles.verificationRow}>
            {profile?.phone && (
              <VerificationItem icon="call" label="Phone Verified" />
            )}
            {user?.email && (
              <VerificationItem icon="mail" label="Email Verified" />
            )}
          </View>
        </View>

        <Text style={[styles.sectionTitle, styles.sectionSpacing]}>Recent Reviews</Text>
        {reviews.length > 0 ? (
          <FlatList
            data={reviews}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <ReviewCard
                item={{
                  id: item.id,
                  client: item.reviewer?.full_name || 'Anonymous',
                  comment: item.comment || 'No comment',
                  rating: item.rating,
                  date: new Date(item.created_at).toLocaleDateString(),
                }}
              />
            )}
            scrollEnabled={false}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          />
        ) : (
          <View style={styles.emptyReviews}>
            <Text style={styles.emptyReviewsText}>No reviews yet</Text>
          </View>
        )}
      </View>
    </View>
  );
}

type StatProps = {
  label: string;
  value: string;
};

function Stat({ label, value }: StatProps) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

type VerificationItemProps = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
};

function VerificationItem({ icon, label }: VerificationItemProps) {
  return (
    <View style={styles.verifyItem}>
      <Ionicons name={icon} size={20} color={BrandColors.primary} />
      <Text style={styles.verifyLabel}>{label}</Text>
    </View>
  );
}

type Review = (typeof reviews)[number];

type ReviewProps = {
  item: Review;
};

function ReviewCard({ item }: ReviewProps) {
  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View>
          <Text style={styles.reviewClient}>{item.client}</Text>
          <Text style={styles.reviewDate}>{item.date}</Text>
        </View>
        <View style={styles.reviewRating}>
          <Ionicons name="star" size={16} color="#F2C94C" />
          <Text style={styles.reviewValue}>{item.rating.toFixed(1)}</Text>
        </View>
      </View>
      <Text style={styles.reviewComment}>{item.comment}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.white,
  },
  header: {
    paddingTop: 60,
    paddingBottom: 28,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: BrandColors.white,
    fontSize: 24,
    fontWeight: '700',
  },
  profileName: {
    color: BrandColors.white,
    fontSize: 22,
    fontWeight: '700',
  },
  profileLocation: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
    marginTop: 4,
  },
  editButton: {
    marginLeft: 'auto',
    width: 42,
    height: 42,
    borderRadius: 21,
    borderColor: 'rgba(255,255,255,0.35)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileStats: {
    marginTop: 24,
    flexDirection: 'row',
    gap: 18,
  },
  statItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
  },
  statValue: {
    color: BrandColors.white,
    fontWeight: '700',
    fontSize: 18,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    marginTop: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 20,
    gap: 18,
  },
  section: {
    backgroundColor: BrandColors.white,
    borderRadius: 20,
    padding: 18,
    shadowColor: '#1f2550',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 12,
  },
  aboutText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#58607A',
  },
  skillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  skillTag: {
    backgroundColor: '#F4F6FB',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  skillLabel: {
    fontSize: 13,
    color: '#434B63',
    fontWeight: '600',
  },
  verificationRow: {
    flexDirection: 'row',
    gap: 12,
  },
  verifyItem: {
    flex: 1,
    backgroundColor: '#F7F2EB',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  verifyLabel: {
    fontSize: 13,
    color: '#232A41',
    fontWeight: '600',
  },
  sectionSpacing: {
    marginTop: 12,
    marginBottom: 12,
  },
  reviewCard: {
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    padding: 16,
    shadowColor: '#1f2550',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reviewClient: {
    fontSize: 15,
    fontWeight: '700',
    color: '#232A41',
  },
  reviewDate: {
    fontSize: 12,
    color: '#7A849D',
    marginTop: 2,
  },
  reviewRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BrandColors.primaryVeryLight,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  reviewValue: {
    fontSize: 13,
    fontWeight: '600',
    color: BrandColors.primary,
  },
  reviewComment: {
    fontSize: 13,
    lineHeight: 19,
    color: '#58607A',
  },
  primaryButton: {
    marginTop: 20,
    marginBottom: 48,
    backgroundColor: BrandColors.black,
    borderRadius: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    alignItems: 'center',
  },
  primaryLabel: {
    color: BrandColors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6F8',
    paddingHorizontal: 20,
    gap: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6F8',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#7A849D',
  },
  emptyReviews: {
    backgroundColor: BrandColors.white,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
  },
  emptyReviewsText: {
    fontSize: 14,
    color: '#7A849D',
  },
});

