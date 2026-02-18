import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { Platform, Alert } from 'react-native';
import { requestLocationPermissionWithExplanation } from './location-permissions';

/**
 * Opens Google Maps with directions to a destination
 * @param destination - The destination coordinates
 * @param destinationName - Optional name for the destination
 */
export async function openGoogleMapsDirections(
  destination: { latitude: number; longitude: number },
  destinationName?: string,
) {
  try {
    // Get current location with permission explanation
    const status = await requestLocationPermissionWithExplanation();
    if (status !== 'granted') {
      if (status === 'denied') {
        Alert.alert(
          'Location Permission Required',
          'Please enable location permissions in your device settings to get directions to gig locations.',
        );
      }
      return;
    }

    const currentLocation = await Location.getCurrentPositionAsync({});
    const origin = `${currentLocation.coords.latitude},${currentLocation.coords.longitude}`;
    const dest = `${destination.latitude},${destination.longitude}`;

    // Google Maps URL format
    // https://www.google.com/maps/dir/?api=1&origin=lat,lng&destination=lat,lng
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${
      destinationName ? `&destination_place_id=${encodeURIComponent(destinationName)}` : ''
    }`;

    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      // Fallback: Try opening with different format
      const fallbackUrl = Platform.select({
        ios: `maps://app?daddr=${dest}&dirflg=d`,
        android: `google.navigation:q=${dest}`,
        default: `https://www.google.com/maps/search/?api=1&query=${dest}`,
      });

      if (fallbackUrl) {
        const canOpenFallback = await Linking.canOpenURL(fallbackUrl);
        if (canOpenFallback) {
          await Linking.openURL(fallbackUrl);
        } else {
          Alert.alert('Error', 'Could not open maps app. Please install Google Maps.');
        }
      }
    }
  } catch (error) {
    console.error('Error opening directions:', error);
    Alert.alert('Error', 'Failed to open directions. Please try again.');
  }
}

/**
 * Opens Google Maps with navigation mode
 * @param destination - The destination coordinates
 */
export async function startGoogleMapsNavigation(
  destination: { latitude: number; longitude: number },
) {
  try {
    const status = await requestLocationPermissionWithExplanation();
    if (status !== 'granted') {
      if (status === 'denied') {
        Alert.alert(
          'Location Permission Required',
          'Please enable location permissions in your device settings to start navigation to gig locations.',
        );
      }
      return;
    }

    const dest = `${destination.latitude},${destination.longitude}`;

    // Use navigation mode (turn-by-turn directions)
    const url = Platform.select({
      ios: `maps://app?daddr=${dest}&dirflg=d`,
      android: `google.navigation:q=${dest}`,
      default: `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`,
    });

    if (url) {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        // Fallback to web directions
        await openGoogleMapsDirections(destination);
      }
    }
  } catch (error) {
    console.error('Error starting navigation:', error);
    Alert.alert('Error', 'Failed to start navigation. Please try again.');
  }
}

/**
 * Gets the current user location with high accuracy (like inDrive/Bolt)
 */
export async function getCurrentLocation(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const status = await requestLocationPermissionWithExplanation();
    if (status !== 'granted') {
      return null;
    }

    // Use high accuracy mode for precise tracking (like inDrive/Bolt)
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High, // High accuracy for precise location
      timeInterval: 5000, // Update every 5 seconds
      distanceInterval: 10, // Update every 10 meters
    });

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  } catch (error) {
    console.error('Error getting current location:', error);
    return null;
  }
}

/**
 * Starts watching user location with high accuracy (for real-time tracking)
 */
export async function watchUserLocation(
  callback: (location: { latitude: number; longitude: number }) => void,
): Promise<Location.LocationSubscription | null> {
  try {
    const status = await requestLocationPermissionWithExplanation();
    if (status !== 'granted') {
      return null;
    }    // Watch position with high accuracy for real-time tracking
    const subscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High, // High accuracy like inDrive/Bolt
        timeInterval: 5000, // Update every 5 seconds
        distanceInterval: 10, // Update every 10 meters
      },
      (location) => {
        callback({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        });
      },
    );

    return subscription;
  } catch (error) {
    console.error('Error watching user location:', error);
    return null;
  }
}
