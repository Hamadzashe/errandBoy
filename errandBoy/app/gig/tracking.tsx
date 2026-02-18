import { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BrandColors } from '@/constants/theme';
import { getGigById } from '@/lib/services/gigs';
import { getAcceptedApplicationForGig, getUserAcceptedApplication } from '@/lib/services/applications';
import { useAuth } from '@/hooks/use-auth';
import { useRole } from '@/contexts/RoleContext';
import TrackingMap from '@/components/TrackingMap';
import * as Location from 'expo-location';
import { watchUserLocation, getCurrentLocation } from '@/lib/services/directions';
import { requestLocationPermissionWithExplanation } from '@/lib/services/location-permissions';

// Conditionally import react-native-maps only on native platforms
let MapView: any = null;
let Marker: any = null;
let Polyline: any = null;

if (Platform.OS !== 'web') {
  try {
    const Maps = require('react-native-maps');
    MapView = Maps.default;
    Marker = Maps.Marker;
    Polyline = Maps.Polyline;
  } catch (error) {
    console.warn('react-native-maps not available:', error);
  }
}

export default function TrackingScreen() {
  const { gigId, workerId, workerName } = useLocalSearchParams<{
    gigId: string;
    workerId?: string;
    workerName?: string;
  }>();
  const router = useRouter();
  const { user } = useAuth();
  const { role } = useRole();
  const [gig, setGig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [workerLocation, setWorkerLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [providerLocation, setProviderLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);

  useEffect(() => {
    if (gigId) {
      loadGig();
    }
  }, [gigId]);

  useEffect(() => {
    if (gig && user) {
      startLocationTracking();
    }

    return () => {
      // Cleanup will be handled by the watchUserLocation subscription
    };
  }, [gig, user, role]);

  const loadGig = async () => {
    if (!gigId || !user) return;

    setLoading(true);
    try {
      const { data, error } = await getGigById(gigId);
      if (error) throw error;
      setGig(data);

      // Load application info
      if (role === 'seeker') {
        const { data: application } = await getUserAcceptedApplication(gigId, user.id);
        if (application) {
          // For seeker, we track their own location
          const location = await getCurrentLocation();
          if (location) {
            setCurrentLocation(location);
            setWorkerLocation(location); // Seeker is the worker
          }
        }
      } else if (role === 'provider') {
        const { data: application } = await getAcceptedApplicationForGig(gigId);
        if (application && workerId) {
          // For provider, we track worker's location
          // In a real implementation, worker location would come from database/real-time updates
          // For now, we'll use current location as a placeholder
          const location = await getCurrentLocation();
          if (location) {
            setProviderLocation(location);
            // Worker location would be fetched from real-time location service
            // For demo, we'll simulate it
            setWorkerLocation(location); // This should come from worker's device
          }
        }
      }
    } catch (error) {
      console.error('Error loading gig:', error);
      Alert.alert('Error', 'Failed to load gig information.');
    } finally {
      setLoading(false);
    }
  };

  const startLocationTracking = async () => {
    try {
      const status = await requestLocationPermissionWithExplanation();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Location permission is required for tracking.');
        return;
      }

      // Watch current user's location
      const subscription = await watchUserLocation((location) => {
        if (role === 'seeker') {
          setCurrentLocation(location);
          setWorkerLocation(location);
        } else if (role === 'provider') {
          setProviderLocation(location);
        }

        // Calculate distance if we have both locations
        if (gig?.location && location) {
          const jobLoc = gig.location as { latitude: number; longitude: number };
          const dist = calculateDistance(
            location.latitude,
            location.longitude,
            jobLoc.latitude,
            jobLoc.longitude,
          );
          setDistance(dist);
        }
      });

      return () => {
        if (subscription) {
          subscription.remove();
        }
      };
    } catch (error) {
      console.error('Error starting location tracking:', error);
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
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
  };

  if (loading || !gig) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
        <Text style={styles.loadingText}>Loading tracking...</Text>
      </View>
    );
  }

  const jobLocation = gig.location as { latitude: number; longitude: number };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color={BrandColors.white} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>
            {role === 'seeker' ? 'Directions to Job' : 'Track Worker'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {role === 'seeker'
              ? 'Navigate to the job location'
              : `Tracking ${workerName || 'Worker'}`}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Map Section */}
        <View style={styles.mapSection}>
          {Platform.OS !== 'web' && MapView ? (
            <TrackingMap
              jobLocation={jobLocation}
              workerLocation={role === 'seeker' ? currentLocation : workerLocation}
              workerName={role === 'seeker' ? undefined : workerName}
              providerLocation={role === 'provider' ? providerLocation : undefined}
              providerName={role === 'provider' ? 'You' : undefined}
              showDirections={role === 'seeker'}
              showTracking={role === 'provider'}
            />
          ) : (
            <View style={styles.mapPlaceholder}>
              <Ionicons name="map-outline" size={48} color="#A3ADC6" />
              <Text style={styles.placeholderText}>Map not available</Text>
            </View>
          )}
        </View>

        {/* Info Cards */}
        <View style={styles.infoSection}>
          {role === 'seeker' && (
            <View style={styles.infoCard}>
              <Ionicons name="navigate" size={24} color={BrandColors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>Job Location</Text>
                <Text style={styles.infoText}>
                  {(gig.location as any)?.address || (gig.location as any)?.area || 'Location'}
                </Text>
                {distance !== null && (
                  <Text style={styles.distanceText}>{distance.toFixed(1)} km away</Text>
                )}
              </View>
            </View>
          )}

          {role === 'provider' && workerLocation && (
            <View style={styles.infoCard}>
              <Ionicons name="location" size={24} color="#FF6B6B" />
              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>{workerName || 'Worker'} Location</Text>
                <Text style={styles.infoText}>Real-time tracking active</Text>
                {distance !== null && (
                  <Text style={styles.distanceText}>
                    {distance.toFixed(1)} km from job location
                  </Text>
                )}
              </View>
            </View>
          )}

          <View style={styles.infoCard}>
            <Ionicons name="time-outline" size={24} color={BrandColors.primary} />
            <View style={styles.infoContent}>
              <Text style={styles.infoTitle}>Status</Text>
              <Text style={styles.infoText}>
                {role === 'seeker' ? 'Navigate to job location' : 'Tracking worker location'}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BrandColors.white,
  },
  header: {
    paddingTop: 52,
    paddingBottom: 24,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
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
    fontSize: 22,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
    marginTop: 4,
  },
  content: {
    flex: 1,
  },
  mapSection: {
    margin: 16,
  },
  mapPlaceholder: {
    height: 300,
    backgroundColor: '#F5F5F5',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    marginTop: 12,
    fontSize: 14,
    color: '#A3ADC6',
  },
  infoSection: {
    paddingHorizontal: 16,
    paddingBottom: 100,
    gap: 12,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: BrandColors.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    shadowColor: '#1F2550',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: BrandColors.black,
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    color: '#7A849D',
  },
  distanceText: {
    fontSize: 14,
    color: BrandColors.primary,
    fontWeight: '600',
    marginTop: 4,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.white,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#7A849D',
  },
});





