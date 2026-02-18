import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

// Conditionally import react-native-maps only on native platforms
let MapView: any = null;
let Marker: any = null;

if (Platform.OS !== 'web') {
  try {
    const Maps = require('react-native-maps');
    MapView = Maps.default;
    Marker = Maps.Marker;
  } catch (error) {
    console.warn('react-native-maps not available:', error);
  }
}
import { useRouter } from 'expo-router';

import { BrandColors, Colors } from '@/constants/theme';
import { availableGigs, Gig } from '@/data/gigs';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getCategoryIcon } from '@/utils/categoryIcons';
import { useAuth } from '@/hooks/use-auth';
import { getAvailableGigs } from '@/lib/services/gigs';
import { useRole } from '@/contexts/RoleContext';
import { getCurrentLocationWithPermission } from '@/lib/services/location-permissions';
import * as Location from 'expo-location';

type ViewMode = 'radar' | 'list';

const INITIAL_REGION = {
  latitude: -1.286389,
  longitude: 36.817223,
  latitudeDelta: 0.035,
  longitudeDelta: 0.035,
};

export default function HomeScreen() {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = Colors[colorScheme];
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { role } = useRole();

  const [viewMode, setViewMode] = useState<ViewMode>('radar');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGigIndex, setActiveGigIndex] = useState(0);
  const [gigs, setGigs] = useState<Gig[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);

  useEffect(() => {
    loadGigs();
    loadUserLocation();
  }, [role, user]);

  const loadUserLocation = async () => {
    try {
      // Request location with clear explanation
      const location = await getCurrentLocationWithPermission();
      
      if (!location) {
        // Location unavailable - this is fine, app can still work without it
        return;
      }

      setUserLocation(location);

      // Check if we have permission before watching position
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        return;
      }

      // Start watching position for real-time updates
      try {
        const locationSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 5000,
            distanceInterval: 10,
          },
          (newLocation) => {
            setUserLocation({
              latitude: newLocation.coords.latitude,
              longitude: newLocation.coords.longitude,
            });
          }
        );

        // Cleanup subscription on unmount
        return () => {
          locationSubscription.remove();
        };
      } catch (watchError: any) {
        // Handle watch position errors gracefully
        const errorMessage = watchError?.message || 'Unknown error';
        if (errorMessage.includes('location services are enabled') || errorMessage.includes('unavailable')) {
          // Location services not available - this is expected in some cases
          console.warn('Location watching unavailable:', errorMessage);
        } else {
          console.error('Error watching location:', watchError);
        }
      }
    } catch (error: any) {
      // Handle location errors gracefully - don't crash the app
      const errorMessage = error?.message || 'Unknown error';
      if (errorMessage.includes('location services are enabled') || errorMessage.includes('unavailable')) {
        // Location services not available - this is expected in some cases
        console.warn('Location services unavailable:', errorMessage);
      } else {
        console.error('Error loading user location:', error);
      }
    }
  };

  const loadGigs = async () => {
    setLoading(true);
    try {
      let dbGigs: any[] | null = null;
      let error: any = null;

      // Load gigs based on role
      if (role === 'provider' && user) {
        // Provider: Load their own gigs
        const { getGigsByCreator } = await import('@/lib/services/gigs');
        const result = await getGigsByCreator(user.id);
        dbGigs = result.data;
        error = result.error;
      } else {
        // Seeker: Load available gigs
        const result = await getAvailableGigs();
        dbGigs = result.data;
        error = result.error;
      }
      
      if (dbGigs && !error) {
        // Convert database format to app format
        const convertedGigs = dbGigs.map((g: any) => ({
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
          professional: g.professional || false,
          description: g.description,
          creator_id: g.creator_id || (g as any).creator_id,
        }));
        setGigs(convertedGigs);
      } else {
        // Fallback to mock data
        setGigs(availableGigs);
      }
    } catch (error) {
      console.error('Error loading gigs:', error);
      // Fallback to mock data
      setGigs(availableGigs);
    } finally {
      setLoading(false);
    }
  };

  const filteredGigs = useMemo(() => {
    let sourceGigs = gigs.length > 0 ? gigs : availableGigs;
    
    // If no role is set yet, show all gigs (default to seeker behavior)
    if (!role) {
      // Default behavior: show all available gigs
      sourceGigs = sourceGigs;
    } else if (role === 'provider' && user) {
      // Provider sees only their own gigs (only filter if creator_id exists)
      sourceGigs = sourceGigs.filter(gig => {
        const creatorId = (gig as any).creator_id;
        return creatorId ? creatorId === user.id : false; // Only show gigs with creator_id matching user
      });
    } else if (role === 'seeker') {
      // Seeker sees available gigs (not their own if logged in, or all if not logged in)
      if (user) {
        sourceGigs = sourceGigs.filter(gig => {
          const creatorId = (gig as any).creator_id;
          // If gig has creator_id, filter out own gigs; otherwise show it (mock data)
          return creatorId ? creatorId !== user.id : true;
        });
      }
      // If not logged in, show all available gigs (default seeker behavior)
    }
    
    // Filter by search query
    if (!searchQuery) return sourceGigs;
    const query = searchQuery.toLowerCase();
    return sourceGigs.filter(
      gig =>
        gig.title.toLowerCase().includes(query) ||
        gig.category.toLowerCase().includes(query) ||
        gig.area.toLowerCase().includes(query),
    );
  }, [searchQuery, gigs, role, user]);

  const activeGig = filteredGigs.length > 0 ? filteredGigs[activeGigIndex % filteredGigs.length] : null;

  const handleToggle = (mode: ViewMode) => setViewMode(mode);

  const handleCancelGig = () => {
    if (filteredGigs.length === 0) return;
    setActiveGigIndex(index => (index + 1) % filteredGigs.length);
  };

  const handleOpenGig = (gig: Gig) => {
    router.push({
      pathname: '/gig/[id]',
      params: { id: gig.id },
    });
  };

  const handlePostGig = () => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    router.push('/post-gig');
  };

  const handleAvatarPress = () => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    router.push('/(tabs)/profile');
  };

  const handleOpenProfessionalJobs = () => router.push('/professional');

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#002F64', '#001F42']} style={styles.headerGradient}>
        <View style={styles.headerTopRow}>
          <Text style={styles.brandTitle}>
            <Text style={styles.brandTitlePart}>errand</Text>
            <Text style={styles.brandTitlePartAccent}>Boy</Text>
          </Text>
          <TouchableOpacity
            style={styles.avatarButton}
            activeOpacity={0.85}
            onPress={handleAvatarPress}>
            <Ionicons
              name={user ? 'person-circle' : 'person-circle-outline'}
              size={24}
              color={BrandColors.white}
            />
          </TouchableOpacity>
        </View>
        <Text style={styles.subtitle}>Find your next gig</Text>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={20} color="#99A3BC" />
          <TextInput
            placeholder="Search for gigs..."
            placeholderTextColor="#99A3BC"
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          <TouchableOpacity onPress={handleOpenProfessionalJobs} activeOpacity={0.8}>
            <Text style={styles.searchTag}>Pro</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.viewToggleContainer}>
          <ToggleButton
            label="Radar View"
            active={viewMode === 'radar'}
            onPress={() => handleToggle('radar')}
          />
          <ToggleButton
            label="List View"
            active={viewMode === 'list'}
            onPress={() => handleToggle('list')}
          />
        </View>
      </LinearGradient>

      <View style={[styles.contentContainer, { backgroundColor: palette.background }]}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={BrandColors.primary} />
            <Text style={styles.loadingText}>Loading gigs...</Text>
          </View>
        ) : viewMode === 'radar' ? (
          <RadarSection
            activeGig={activeGig || null}
            gigs={filteredGigs}
            userLocation={userLocation}
            onCancelGig={handleCancelGig}
            onOpenGig={handleOpenGig}
          />
        ) : filteredGigs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No gigs found</Text>
            <Text style={styles.emptySubtext}>
              {searchQuery ? 'Try a different search term' : 'Check back later for new gigs'}
            </Text>
          </View>
        ) : (
          <GigList gigs={filteredGigs} onPressCard={handleOpenGig} />
        )}
      </View>

      <TouchableOpacity style={styles.fab} activeOpacity={0.9} onPress={handlePostGig}>
        <Ionicons name="add" size={28} color={BrandColors.white} />
      </TouchableOpacity>
    </View>
  );
}

type ToggleButtonProps = {
  label: string;
  active: boolean;
  onPress: () => void;
};

function ToggleButton({ label, active, onPress }: ToggleButtonProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.toggleButton, active ? styles.toggleActive : styles.toggleInactive]}>
      <Text style={[styles.toggleLabel, active && styles.toggleLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

type RadarSectionProps = {
  gigs: Gig[];
  activeGig: Gig | null;
  userLocation: { latitude: number; longitude: number } | null;
  onCancelGig: () => void;
  onOpenGig: (gig: Gig) => void;
};

function RadarSection({ gigs, activeGig, userLocation, onCancelGig, onOpenGig }: RadarSectionProps) {
  // Use user location as default, fallback to active gig, then default coordinates
  const defaultCoords = userLocation || activeGig?.coordinates || { latitude: -1.286389, longitude: 36.817223 };
  
  const [region, setRegion] = useState({
    ...INITIAL_REGION,
    latitude: defaultCoords.latitude,
    longitude: defaultCoords.longitude,
  });

  useEffect(() => {
    // Prioritize user location, then active gig, then default
    const coords = userLocation || activeGig?.coordinates || { latitude: -1.286389, longitude: 36.817223 };
    setRegion({
      ...INITIAL_REGION,
      latitude: coords.latitude,
      longitude: coords.longitude,
    });
  }, [activeGig?.id, userLocation]);

  // Web fallback - show placeholder instead of map
  if (Platform.OS === 'web' || !MapView || !Marker) {
    return (
      <View style={styles.radarContainer}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: BrandColors.softGray, justifyContent: 'center', alignItems: 'center' }]}>
          <Ionicons name="map-outline" size={64} color={BrandColors.slate} />
          <Text style={{ marginTop: 16, color: BrandColors.slate, fontSize: 16 }}>
            Map view is not available on web
          </Text>
          <Text style={{ marginTop: 8, color: BrandColors.slate, fontSize: 14 }}>
            Please use the list view or open on a mobile device
          </Text>
        </View>

      <View style={styles.radarOverlay}>
        <View style={styles.radarCore}>
          <RadarPulse delay={0} />
          <RadarPulse delay={700} />
          <RadarPulse delay={1400} />
          <View style={styles.radarDot} />
        </View>
      </View>

      {activeGig ? (
        <View style={styles.radarGigCard}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.gigCategory}>{activeGig.category}</Text>
              <Text style={styles.gigTitle}>{activeGig.title}</Text>
              <Text style={styles.gigMeta}>
                {activeGig.area} • {activeGig.distanceKm.toFixed(1)} km away
              </Text>
            </View>
            <Text style={styles.gigPrice}>${activeGig.price}</Text>
          </View>
          <View style={styles.gigActions}>
            <TouchableOpacity style={styles.secondaryButton} onPress={onCancelGig}>
              <Text style={styles.secondaryButtonLabel}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onOpenGig(activeGig)}>
              <Text style={styles.primaryButtonLabel}>View Gig</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.radarGigCard}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.gigCategory}>No gigs available</Text>
              <Text style={styles.gigTitle}>Looking for gigs near you</Text>
              <Text style={styles.gigMeta}>
                {userLocation ? 'Your location is shown on the map' : 'Enable location to see nearby gigs'}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
  }

  // Native platforms - render MapView with Google Maps provider
  // Double-check MapView is available
  if (!MapView || !Marker) {
    return (
      <View style={styles.radarContainer}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: BrandColors.softGray, justifyContent: 'center', alignItems: 'center' }]}>
          <Ionicons name="map-outline" size={64} color={BrandColors.slate} />
          <Text style={{ marginTop: 16, color: BrandColors.slate, fontSize: 16 }}>
            Map view is not available
          </Text>
          <Text style={{ marginTop: 8, color: BrandColors.slate, fontSize: 14 }}>
            Please use the list view
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.radarContainer}>
      <MapView
        provider={Platform.OS === 'ios' ? 'google' : undefined} // Use Google Maps on iOS, default (Google) on Android
        style={StyleSheet.absoluteFill}
        region={region}
        onRegionChangeComplete={setRegion}
        customMapStyle={customMapStyle}
        showsUserLocation
        showsMyLocationButton={false}
        zoomEnabled={true}
        scrollEnabled={true}
        pitchEnabled={true}
        rotateEnabled={true}
        zoomControlEnabled={false}
        minZoomLevel={10}
        maxZoomLevel={20}
      >
        {gigs.map(gig => {
          // Ensure coordinates exist
          const coords = gig.coordinates || { latitude: -1.286389, longitude: 36.817223 };
          return (
            <Marker
              key={gig.id}
              coordinate={coords}
              title={String(gig.title || 'Gig')}
              description={String(`${gig.category} • ${(gig.distanceKm || 0).toFixed(1)} km`)}>
              <View style={styles.marker}>
                <Ionicons name={getCategoryIcon(gig.category)} color={BrandColors.white} size={18} />
                <Text style={styles.markerPrice}>${gig.price}</Text>
              </View>
            </Marker>
          );
        })}
      </MapView>

      <View style={styles.radarOverlay}>
        <View style={styles.radarCore}>
          <RadarPulse delay={0} />
          <RadarPulse delay={700} />
          <RadarPulse delay={1400} />
          <View style={styles.radarDot} />
        </View>
      </View>

      {activeGig ? (
        <View style={styles.radarGigCard}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.gigCategory}>{activeGig.category}</Text>
              <Text style={styles.gigTitle}>{activeGig.title}</Text>
              <Text style={styles.gigMeta}>
                {activeGig.area} • {activeGig.distanceKm.toFixed(1)} km away
              </Text>
            </View>
            <Text style={styles.gigPrice}>${activeGig.price}</Text>
          </View>
          <View style={styles.gigActions}>
            <TouchableOpacity style={styles.secondaryButton} onPress={onCancelGig}>
              <Text style={styles.secondaryButtonLabel}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryButton} onPress={() => onOpenGig(activeGig)}>
              <Text style={styles.primaryButtonLabel}>View Gig</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.radarGigCard}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.gigCategory}>No gigs available</Text>
              <Text style={styles.gigTitle}>Looking for gigs near you</Text>
              <Text style={styles.gigMeta}>
                {userLocation ? 'Your location is shown on the map' : 'Enable location to see nearby gigs'}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

type GigListProps = {
  gigs: Gig[];
  onPressCard: (gig: Gig) => void;
};

function GigList({ gigs, onPressCard }: GigListProps) {
  return (
    <FlatList
      data={gigs}
      keyExtractor={gig => gig.id}
      contentContainerStyle={styles.listContent}
      renderItem={({ item }) => <GigCard gig={item} onPress={() => onPressCard(item)} />}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Available Gigs</Text>
          <Text style={styles.listCount}>{gigs.length} found</Text>
        </View>
      }
    />
  );
}

type GigCardProps = {
  gig: Gig;
  onPress: () => void;
};

function GigCard({ gig, onPress }: GigCardProps) {
  return (
    <TouchableOpacity style={styles.gigCard} activeOpacity={0.9} onPress={onPress}>
      <View style={styles.iconBadge}>
        <Ionicons name={getCategoryIcon(gig.category)} size={24} color={BrandColors.white} />
      </View>
      <View style={styles.gigBody}>
        <View>
          <Text style={styles.gigCardTitle}>{gig.title}</Text>
          <View style={styles.gigTags}>
            <Tag label={gig.category} />
            <Tag label={`${gig.rating.toFixed(1)} (${gig.reviews})`} icon="star" />
            <Tag label={`${gig.area} • ${gig.distanceKm.toFixed(1)} km`} icon="location" />
          </View>
        </View>
      </View>
      <View style={styles.priceBadge}>
        <Text style={styles.priceText}>${gig.price}</Text>
      </View>
    </TouchableOpacity>
  );
}

type TagProps = {
  label: string;
  icon?: 'star' | 'location';
};

function Tag({ label, icon }: TagProps) {
  return (
    <View style={styles.tag}>
      {icon === 'star' && <Ionicons name="star" size={14} color="#F2C94C" style={styles.tagIcon} />}
      {icon === 'location' && (
        <Ionicons name="location" size={14} color={BrandColors.primary} style={styles.tagIcon} />
      )}
      <Text style={styles.tagLabel}>{label}</Text>
    </View>
  );
}

type RadarPulseProps = { delay: number };

function RadarPulse({ delay }: RadarPulseProps) {
  const animated = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    animated.setValue(0);
  }, [animated]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(animated, {
        toValue: 1,
        duration: 2600,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    );
    const timeout = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timeout);
      loop.stop();
      animated.setValue(0);
    };
  }, [animated, delay]);

  const scale = animated.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1.6],
  });

  const opacity = animated.interpolate({
    inputRange: [0, 0.5, 0.8, 1],
    outputRange: [0.8, 0.5, 0.2, 0],
  });

  return (
    <Animated.View
      style={[
        styles.radarPulse,
        {
          transform: [{ scale }],
          opacity,
        },
      ]}
    />
  );
}

const customMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#1D2C4D' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8EC3B9' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1A3646' }] },
  {
    featureType: 'administrative.country',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#4B6878' }],
  },
  {
    featureType: 'administrative.land_parcel',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#212a37' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9ca5b3' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#2c6675' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#255763' }],
  },
  {
    featureType: 'transit',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#0e1626' }],
  },
];

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BrandColors.white,
  },
  headerGradient: {
    paddingTop: Platform.select({ ios: 72, android: 48, default: 48 }),
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandTitle: {
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: 2,
    fontStyle: 'italic',
    fontFamily: Platform.select({
      ios: 'Snell Roundhand',
      android: 'serif',
      default: 'Georgia, serif',
    }),
  },
  brandTitlePart: {
    color: BrandColors.white,
  },
  brandTitlePartAccent: {
    color: '#FF7F50',
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    color: BrandColors.white,
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
  },
  searchBar: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BrandColors.white,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#2E364F',
  },
  searchTag: {
    backgroundColor: '#182546',
    color: BrandColors.white,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    fontSize: 13,
    fontWeight: '600',
  },
  viewToggleContainer: {
    marginTop: 20,
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.34)',
    borderRadius: 18,
    padding: 4,
    gap: 8,
    alignSelf: 'flex-start',
  },
  toggleButton: {
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  toggleActive: {
    backgroundColor: BrandColors.black,
  },
  toggleInactive: {
    backgroundColor: 'transparent',
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#232A41',
  },
  toggleLabelActive: {
    color: BrandColors.white,
  },
  contentContainer: {
    flex: 1,
    paddingTop: 24,
    paddingHorizontal: 16,
  },
  radarContainer: {
    flex: 1,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: '#0E1626',
  },
  radarOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarCore: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarPulse: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: '#FFD700',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  radarDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFD700',
    borderWidth: 3,
    borderColor: BrandColors.white,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 8,
  },
  radarGigCard: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    borderRadius: 20,
    padding: 18,
    backgroundColor: BrandColors.white,
    gap: 16,
    shadowColor: '#1F2550',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  gigCategory: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F29E11',
  },
  gigTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#232A41',
    marginTop: 4,
  },
  gigMeta: {
    fontSize: 13,
    color: '#7A849D',
    marginTop: 2,
  },
  gigPrice: {
    fontSize: 20,
    fontWeight: '700',
    color: '#232A41',
  },
  gigActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: BrandColors.black,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonLabel: {
    color: BrandColors.white,
    fontWeight: '600',
    fontSize: 15,
  },
  secondaryButton: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D3D9E6',
  },
  secondaryButtonLabel: {
    color: '#232A41',
    fontWeight: '600',
    fontSize: 15,
  },
  listContent: {
    paddingBottom: 180,
    gap: 16,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  listTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#232A41',
  },
  listCount: {
    fontSize: 14,
    color: '#7A849D',
  },
  gigCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: BrandColors.white,
    borderRadius: 20,
    gap: 16,
    shadowColor: '#1F2550',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BrandColors.primary,
  },
  gigBody: {
    flex: 1,
    gap: 10,
  },
  gigCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#232A41',
  },
  gigTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F4F6FB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagLabel: {
    fontSize: 12,
    color: '#434B63',
    fontWeight: '600',
  },
  tagIcon: {
    marginRight: -2,
  },
  priceBadge: {
    backgroundColor: BrandColors.primaryVeryLight,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  priceText: {
    fontWeight: '700',
    color: BrandColors.primary,
    fontSize: 16,
  },
  marker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: BrandColors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  markerPrice: {
    fontWeight: '600',
    color: BrandColors.white,
  },
  fab: {
    position: 'absolute',
    right: 22,
    bottom: 140,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: BrandColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1F2550',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 12,
    elevation: 12,
    zIndex: 1000,
  },
  logo: {
    width: 180,
    height: 60,
  },
});

