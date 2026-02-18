import * as Location from 'expo-location';
import { Alert, Platform } from 'react-native';

/**
 * Requests location permission with a clear explanation
 * Shows an explanation dialog before requesting system permissions
 */
export async function requestLocationPermissionWithExplanation(): Promise<Location.PermissionStatus> {
  try {
    // First, check if permission is already granted
    const { status: existingStatus } = await Location.getForegroundPermissionsAsync();
    
    if (existingStatus === 'granted') {
      return existingStatus;
    }

    // Show explanation dialog before requesting permission
    // This custom dialog appears BEFORE the system permission dialog
    return new Promise((resolve) => {
      Alert.alert(
        'Location Permission Needed',
        'errandBoy needs your location to:\n\n' +
        '• Show nearby gigs on the map\n' +
        '• Provide directions to job locations\n' +
        '• Enable real-time tracking when working on gigs\n\n' +
        'Your location is only used while the app is open and helps you find work opportunities near you.\n\n' +
        'After you tap "Allow Location", your device will ask for permission. Please allow it to continue.',
        [
          {
            text: 'Not Now',
            style: 'cancel',
            onPress: () => resolve(existingStatus),
          },
          {
            text: 'Allow Location',
            style: 'default',
            onPress: async () => {
              // Request permission after user confirms
              // This will trigger the system permission dialog which uses the descriptions from app.json
              const { status } = await Location.requestForegroundPermissionsAsync();
              resolve(status);
            },
          },
        ],
        { cancelable: true }
      );
    });
  } catch (error) {
    console.error('Error requesting location permission:', error);
    return 'denied';
  }
}

/**
 * Gets the current user location with permission explanation
 */
export async function getCurrentLocationWithPermission(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    const status = await requestLocationPermissionWithExplanation();
    
    if (status !== 'granted') {
      if (status === 'denied') {
        Alert.alert(
          'Location Permission Denied',
          'To use location features, please enable location permissions in your device settings.',
          [
            { text: 'OK', style: 'default' }
          ]
        );
      }
      return null;
    }

    // Use high accuracy mode for precise tracking
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      timeInterval: 5000,
      distanceInterval: 10,
    });

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  } catch (error: any) {
    // Handle location errors gracefully
    const errorMessage = error?.message || 'Unknown error';
    if (errorMessage.includes('location services are enabled') || errorMessage.includes('unavailable')) {
      // Location services not available - this is expected in some cases
      console.warn('Location services unavailable:', errorMessage);
    } else {
      console.error('Error getting current location:', error);
    }
    return null;
  }
}

