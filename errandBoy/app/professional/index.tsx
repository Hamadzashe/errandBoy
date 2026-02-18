import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { BrandColors } from '@/constants/theme';
import { professionalJobs } from '@/data/gigs';
import { getCategoryIcon } from '@/utils/categoryIcons';
import { getAvailableGigs } from '@/lib/services/gigs';
import { useAuth } from '@/hooks/use-auth';

export default function ProfessionalJobsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfessionalJobs();
  }, []);

  const loadProfessionalJobs = async () => {
    setLoading(true);
    try {
      const { data: dbGigs, error } = await getAvailableGigs();
      
      if (dbGigs && !error) {
        // Filter professional gigs
        const professional = dbGigs.filter((g: any) => g.professional);
        
        // Convert to app format
        const convertedJobs = professional.map((g: any) => ({
          id: g.id,
          title: g.title,
          category: g.category,
          price: typeof g.price === 'number' ? g.price : parseFloat(g.price),
          coordinates: {
            latitude: (g.location as any)?.latitude || -1.286389,
            longitude: (g.location as any)?.longitude || 36.817223,
          },
          area: (g.location as any)?.area || (g.location as any)?.address || 'Location',
          distanceKm: g.distance_km || 0,
          duration: g.duration || 'Not specified',
          responseTime: g.response_time || 'Not specified',
          rating: g.creator?.rating || 4.5,
          reviews: g.creator?.total_reviews || 0,
          professional: true,
        }));
        
        if (convertedJobs.length > 0) {
          setJobs(convertedJobs);
        } else {
          // Fallback to mock data
          setJobs(professionalJobs);
        }
      } else {
        // Fallback to mock data
        setJobs(professionalJobs);
      }
    } catch (error) {
      console.error('Error loading professional jobs:', error);
      // Fallback to mock data
      setJobs(professionalJobs);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = (jobId: string) => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    router.push({ pathname: '/gig/[id]', params: { id: jobId } });
  };

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Professional Jobs</Text>
          <Text style={styles.headerSubtitle}>Curated roles for experts</Text>
        </View>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <View style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={BrandColors.primary} />
            <Text style={styles.loadingText}>Loading professional jobs...</Text>
          </View>
        ) : jobs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No professional jobs available</Text>
            <Text style={styles.emptySubtext}>Check back later for new opportunities</Text>
          </View>
        ) : (
          jobs.map(job => (
            <TouchableOpacity
              key={job.id}
              style={styles.jobCard}
              activeOpacity={0.9}
              onPress={() => handleApply(job.id)}>
            <View style={styles.jobIcon}>
              <Ionicons name={getCategoryIcon(job.category)} size={24} color={BrandColors.primary} />
            </View>
            <View style={styles.jobBody}>
              <Text style={styles.jobTitle}>{job.title}</Text>
              <View style={styles.jobMeta}>
                <Text style={styles.jobBadge}>Professional</Text>
                <View style={styles.metaRow}>
                  <Ionicons name="star" size={14} color="#F2C94C" />
                  <Text style={styles.metaText}>{job.rating.toFixed(1)} ({job.reviews})</Text>
                </View>
                <View style={styles.metaRow}>
                  <Ionicons name="location-sharp" size={14} color={BrandColors.primary} />
                  <Text style={styles.metaText}>{job.area} • {job.distanceKm.toFixed(1)} km</Text>
                </View>
              </View>
            </View>
            <View style={styles.jobPrice}>
              <Text style={styles.priceValue}>${job.price}</Text>
              <Text style={styles.priceLabel}>Offer</Text>
            </View>
          </TouchableOpacity>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F6F8',
  },
  header: {
    paddingTop: 52,
    paddingBottom: 20,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: BrandColors.white,
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    marginTop: 4,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  jobCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: BrandColors.white,
    borderRadius: 20,
    padding: 18,
    shadowColor: '#1f2550',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  jobIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: BrandColors.primaryVeryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jobBody: {
    flex: 1,
    gap: 10,
  },
  jobTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#232A41',
  },
  jobMeta: {
    gap: 6,
  },
  jobBadge: {
    alignSelf: 'flex-start',
    backgroundColor: BrandColors.primaryVeryLight,
    color: BrandColors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    color: '#5C667E',
    fontWeight: '600',
  },
  jobPrice: {
    alignItems: 'flex-end',
    gap: 4,
  },
  priceValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
  },
  priceLabel: {
    fontSize: 12,
    color: '#7A849D',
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
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 8,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#7A849D',
    textAlign: 'center',
  },
});

