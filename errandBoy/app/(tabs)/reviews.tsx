import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/hooks/use-auth';
import { getUserReviews, ReviewWithDetails } from '@/lib/services/reviews';
import { getUserProfile } from '@/lib/services/users';

type ReviewFilter = 'received' | 'given';

export default function ReviewsScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user } = useAuth();
  const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ReviewFilter>('received');

  useEffect(() => {
    if (user) {
      loadData();
    } else {
      setLoading(false);
    }
  }, [user, filter]);

  const loadData = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Load user profile for rating display
      const { data: profile } = await getUserProfile(user.id);
      if (profile) setUserProfile(profile);

      // Load reviews based on filter
      if (filter === 'received') {
        const { data, error } = await getUserReviews(user.id);
        if (error) {
          console.error('Error loading reviews:', error);
        } else if (data) {
          setReviews(data);
        }
      } else {
        // For "given" reviews, we'd need a different function
        // For now, using the same as received
        const { data, error } = await getUserReviews(user.id);
        if (error) {
          console.error('Error loading reviews:', error);
        } else if (data) {
          setReviews(data);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
  };

  const renderStars = (rating: number) => {
    return (
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map(star => (
          <Ionicons
            key={star}
            name={star <= rating ? 'star' : 'star-outline'}
            size={16}
            color={star <= rating ? '#F2C94C' : '#D3D9E6'}
          />
        ))}
      </View>
    );
  };

  if (!user) {
    return (
      <View style={styles.root}>
        <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Reviews & Ratings</Text>
          <View style={{ width: 38 }} />
        </LinearGradient>
        <View style={[styles.content, { backgroundColor: palette.background }]}>
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Please log in to view your reviews</Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push('/auth/login')}>
              <Text style={styles.primaryLabel}>Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.root}>
        <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Reviews & Ratings</Text>
          <View style={{ width: 38 }} />
        </LinearGradient>
        <View style={[styles.content, { backgroundColor: palette.background }]}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={BrandColors.primary} />
            <Text style={styles.loadingText}>Loading reviews...</Text>
          </View>
        </View>
      </View>
    );
  }

  const averageRating = userProfile?.rating || 0;
  const totalReviews = userProfile?.total_reviews || 0;

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Reviews & Ratings</Text>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <ScrollView
        style={[styles.content, { backgroundColor: palette.background }]}
        showsVerticalScrollIndicator={false}>
        {/* Rating Summary */}
        <View style={styles.summarySection}>
          <View style={styles.ratingCard}>
            <Text style={styles.ratingValue}>{averageRating.toFixed(1)}</Text>
            <View style={styles.starsContainer}>
              {[1, 2, 3, 4, 5].map(star => (
                <Ionicons
                  key={star}
                  name={star <= Math.round(averageRating) ? 'star' : 'star-outline'}
                  size={24}
                  color={star <= Math.round(averageRating) ? '#F2C94C' : '#D3D9E6'}
                />
              ))}
            </View>
            <Text style={styles.ratingCount}>{totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}</Text>
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterSection}>
          <TouchableOpacity
            style={[styles.filterButton, filter === 'received' && styles.filterButtonActive]}
            onPress={() => setFilter('received')}>
            <Text
              style={[
                styles.filterButtonText,
                filter === 'received' && styles.filterButtonTextActive,
              ]}>
              Received
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterButton, filter === 'given' && styles.filterButtonActive]}
            onPress={() => setFilter('given')}>
            <Text
              style={[
                styles.filterButtonText,
                filter === 'given' && styles.filterButtonTextActive,
              ]}>
              Given
            </Text>
          </TouchableOpacity>
        </View>

        {/* Reviews List */}
        <View style={styles.reviewsSection}>
          <Text style={styles.sectionTitle}>
            {filter === 'received' ? 'Reviews About You' : 'Reviews You\'ve Written'}
          </Text>
          {reviews.length === 0 ? (
            <View style={styles.emptyReviews}>
              <Ionicons name="star-outline" size={48} color="#A3ADC6" />
              <Text style={styles.emptyReviewsText}>
                {filter === 'received' ? 'No reviews yet' : 'You haven\'t written any reviews'}
              </Text>
              <Text style={styles.emptyReviewsSubtext}>
                {filter === 'received'
                  ? 'Complete gigs to receive reviews!'
                  : 'Review completed gigs to help others!'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={reviews}
              keyExtractor={item => item.id}
              scrollEnabled={false}
              renderItem={({ item }) => <ReviewCard review={item} />}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function ReviewCard({ review }: { review: ReviewWithDetails }) {
  const reviewerName = review.reviewer?.full_name || 'Anonymous';
  const gigTitle = review.gig?.title || 'Gig';
  const gigCategory = review.gig?.category || '';

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
    });
  };

  const renderStars = (rating: number) => {
    return (
      <View style={styles.starsContainer}>
        {[1, 2, 3, 4, 5].map(star => (
          <Ionicons
            key={star}
            name={star <= rating ? 'star' : 'star-outline'}
            size={16}
            color={star <= rating ? '#F2C94C' : '#D3D9E6'}
          />
        ))}
      </View>
    );
  };

  return (
    <View style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <View style={styles.reviewerInfo}>
          <View style={styles.reviewerAvatar}>
            <Text style={styles.reviewerInitials}>
              {reviewerName
                .split(' ')
                .map(n => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2)}
            </Text>
          </View>
          <View style={styles.reviewerDetails}>
            <Text style={styles.reviewerName}>{reviewerName}</Text>
            <Text style={styles.reviewDate}>{formatDate(review.created_at)}</Text>
          </View>
        </View>
        {renderStars(review.rating)}
      </View>
      <View style={styles.gigInfo}>
        <Ionicons name="briefcase-outline" size={14} color="#7A849D" />
        <Text style={styles.gigInfoText}>{gigTitle}</Text>
        {gigCategory && <Text style={styles.gigCategory}> • {gigCategory}</Text>}
      </View>
      {review.comment && (
        <Text style={styles.reviewComment}>{review.comment}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.white,
  },
  header: {
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: BrandColors.white,
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: '#7A849D',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
    gap: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
    textAlign: 'center',
  },
  primaryButton: {
    backgroundColor: BrandColors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  primaryLabel: {
    color: BrandColors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  summarySection: {
    padding: 16,
  },
  ratingCard: {
    backgroundColor: BrandColors.white,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  ratingValue: {
    fontSize: 48,
    fontWeight: '700',
    color: '#232A41',
  },
  starsContainer: {
    flexDirection: 'row',
    gap: 4,
  },
  ratingCount: {
    fontSize: 14,
    color: '#7A849D',
    fontWeight: '500',
  },
  filterSection: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: BrandColors.white,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E6EE',
  },
  filterButtonActive: {
    backgroundColor: BrandColors.primary,
    borderColor: BrandColors.primary,
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7A849D',
  },
  filterButtonTextActive: {
    color: BrandColors.white,
  },
  reviewsSection: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
    marginBottom: 16,
  },
  emptyReviews: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyReviewsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#232A41',
  },
  emptyReviewsSubtext: {
    fontSize: 14,
    color: '#7A849D',
  },
  reviewCard: {
    backgroundColor: BrandColors.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  reviewerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  reviewerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewerInitials: {
    fontSize: 14,
    fontWeight: '600',
    color: BrandColors.white,
  },
  reviewerDetails: {
    flex: 1,
    gap: 2,
  },
  reviewerName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#232A41',
  },
  reviewDate: {
    fontSize: 13,
    color: '#7A849D',
  },
  gigInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gigInfoText: {
    fontSize: 13,
    color: '#7A849D',
    fontWeight: '500',
  },
  gigCategory: {
    fontSize: 13,
    color: '#7A849D',
  },
  reviewComment: {
    fontSize: 14,
    color: '#232A41',
    lineHeight: 20,
    marginTop: 4,
  },
  separator: {
    height: 12,
  },
});

