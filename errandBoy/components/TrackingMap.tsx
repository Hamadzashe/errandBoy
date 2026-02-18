import { useEffect, useState } from 'react';
import { View, StyleSheet, Text, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BrandColors } from '@/constants/theme';
import * as Location from 'expo-location';
import { watchUserLocation } from '@/lib/services/directions';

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

interface TrackingMapProps {
  jobLocation: { latitude: number; longitude: number };
  workerLocation?: { latitude: number; longitude: number } | null;
  workerName?: string;
  providerLocation?: { latitude: number; longitude: number } | null;
  providerName?: string;
  showDirections?: boolean; // For seeker - show route to job
  showTracking?: boolean; // For provider - show worker location
}

export default function TrackingMap({
  jobLocation,
  workerLocation,
  workerName,
  providerLocation,
  providerName,
  showDirections = false,
  showTracking = false,
}: TrackingMapProps) {
  const [currentLocation, setCurrentLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'web' || !MapView) {
      setLoading(false);
      return;
    }

    // Get current location
    const getLocation = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          setCurrentLocation({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });
        }
      } catch (error) {
        console.error('Error getting location:', error);
      } finally {
        setLoading(false);
      }
    };

    getLocation();

    // Watch location updates if tracking
    let subscription: Location.LocationSubscription | null = null;
    if (showTracking || showDirections) {
      watchUserLocation((location) => {
        setCurrentLocation(location);
      }).then((sub) => {
        subscription = sub;
      });
    }

    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, [showTracking, showDirections]);

  if (Platform.OS === 'web' || !MapView) {
    return (
      <View style={styles.placeholder}>
        <Ionicons name="map-outline" size={48} color="#A3ADC6" />
        <Text style={styles.placeholderText}>Map not available on web</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={BrandColors.primary} />
        <Text style={styles.loadingText}>Loading map...</Text>
      </View>
    );
  }

  // Calculate region to show all markers
  const locations = [
    jobLocation,
    workerLocation,
    providerLocation,
    currentLocation,
  ].filter(Boolean) as { latitude: number; longitude: number }[];

  const minLat = Math.min(...locations.map(l => l.latitude));
  const maxLat = Math.max(...locations.map(l => l.latitude));
  const minLng = Math.min(...locations.map(l => l.longitude));
  const maxLng = Math.max(...locations.map(l => l.longitude));

  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const latDelta = Math.max((maxLat - minLat) * 1.5, 0.01);
  const lngDelta = Math.max((maxLng - minLng) * 1.5, 0.01);

  const region = {
    latitude: centerLat,
    longitude: centerLng,
    latitudeDelta: latDelta,
    longitudeDelta: lngDelta,
  };

  return (
    <View style={styles.container}>
      <MapView
        provider={Platform.OS === 'ios' ? 'google' : undefined}
        style={styles.map}
        region={region}
        showsUserLocation={true}
        showsMyLocationButton={false}
        customMapStyle={[
          {
            elementType: 'geometry',
            stylers: [{ color: '#f5f5f5' }],
          },
          {
            elementType: 'labels.icon',
            stylers: [{ visibility: 'off' }],
          },
          {
            elementType: 'labels.text.fill',
            stylers: [{ color: '#616161' }],
          },
          {
            elementType: 'labels.text.stroke',
            stylers: [{ color: '#f5f5f5' }],
          },
        ]}>
        {/* Job Location Marker */}
        <Marker
          coordinate={jobLocation}
          title="Job Location"
          description="Destination">
          <View style={[styles.markerContainer, styles.jobMarker]}>
            <Ionicons name="location" size={24} color={BrandColors.white} />
          </View>
        </Marker>

        {/* Worker Location Marker (if tracking) */}
        {showTracking && workerLocation && (
          <Marker
            coordinate={workerLocation}
            title={workerName || 'Worker'}
            description="Worker Location">
            <View style={[styles.markerContainer, styles.workerMarker]}>
              <Ionicons name="person" size={20} color={BrandColors.white} />
            </View>
          </Marker>
        )}

        {/* Provider Location Marker (if tracking) */}
        {showTracking && providerLocation && (
          <Marker
            coordinate={providerLocation}
            title={providerName || 'You'}
            description="Your Location">
            <View style={[styles.markerContainer, styles.providerMarker]}>
              <Ionicons name="home" size={20} color={BrandColors.white} />
            </View>
          </Marker>
        )}

        {/* Current Location Marker (for seeker directions) */}
        {showDirections && currentLocation && (
          <Marker
            coordinate={currentLocation}
            title="Your Location"
            description="Starting Point">
            <View style={[styles.markerContainer, styles.currentMarker]}>
              <Ionicons name="navigate" size={20} color={BrandColors.white} />
            </View>
          </Marker>
        )}

        {/* Route Line (for seeker directions) */}
        {showDirections && currentLocation && (
          <Polyline
            coordinates={[currentLocation, jobLocation]}
            strokeColor={BrandColors.primary}
            strokeWidth={4}
          />
        )}

        {/* Route Line (for provider tracking) */}
        {showTracking && workerLocation && providerLocation && (
          <Polyline
            coordinates={[providerLocation, workerLocation]}
            strokeColor="#FF6B6B"
            strokeWidth={3}
            lineDashPattern={[5, 5]}
          />
        )}
      </MapView>

      {/* Info Overlay */}
      <View style={styles.infoOverlay}>
        {showDirections && currentLocation && (
          <View style={styles.infoCard}>
            <Ionicons name="navigate" size={16} color={BrandColors.primary} />
            <Text style={styles.infoText}>
              Navigate to job location
            </Text>
          </View>
        )}
        {showTracking && workerLocation && (
          <View style={styles.infoCard}>
            <Ionicons name="location" size={16} color="#FF6B6B" />
            <Text style={styles.infoText}>
              {workerName || 'Worker'} location
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 300,
    borderRadius: 16,
    overflow: 'hidden',
    marginVertical: 16,
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: BrandColors.white,
  },
  jobMarker: {
    backgroundColor: BrandColors.primary,
  },
  workerMarker: {
    backgroundColor: '#FF6B6B',
  },
  providerMarker: {
    backgroundColor: '#4ECDC4',
  },
  currentMarker: {
    backgroundColor: BrandColors.success,
  },
  infoOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    gap: 8,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: BrandColors.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  infoText: {
    fontSize: 12,
    color: BrandColors.black,
    fontWeight: '600',
  },
  placeholder: {
    height: 300,
    backgroundColor: '#F5F5F5',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  placeholderText: {
    marginTop: 12,
    fontSize: 14,
    color: '#A3ADC6',
  },
  loadingContainer: {
    height: 300,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#7A849D',
  },
});





