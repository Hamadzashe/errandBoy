# Google Maps Setup Guide

## Overview
This app uses Google Maps on all platforms (iOS, Android) via `react-native-maps`. This guide explains how to configure Google Maps API keys.

## Prerequisites
1. A Google Cloud Platform account
2. A project in Google Cloud Console
3. Google Maps SDK enabled for your project

## Step 1: Get Google Maps API Keys

### For Android:
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create or select a project
3. Enable **Maps SDK for Android** API
4. Go to **Credentials** → **Create Credentials** → **API Key**
5. Restrict the API key to **Maps SDK for Android** (recommended for security)
6. Copy the API key

### For iOS:
1. In the same Google Cloud Console project
2. Enable **Maps SDK for iOS** API
3. Go to **Credentials** → **Create Credentials** → **API Key** (or use existing)
4. Restrict the API key to **Maps SDK for iOS** (recommended for security)
5. Copy the API key

**Note:** You can use the same API key for both platforms, or create separate keys for better security.

## Step 2: Configure API Keys in app.json

Update `app.json` with your Google Maps API keys:

```json
{
  "expo": {
    "plugins": [
      [
        "react-native-maps",
        {
          "googleMapsApiKey": "YOUR_GOOGLE_MAPS_API_KEY_HERE"
        }
      ]
    ],
    "ios": {
      "config": {
        "googleMapsApiKey": "YOUR_GOOGLE_MAPS_API_KEY_HERE"
      }
    },
    "android": {
      "config": {
        "googleMaps": {
          "apiKey": "YOUR_GOOGLE_MAPS_API_KEY_HERE"
        }
      }
    }
  }
}
```

Replace `YOUR_GOOGLE_MAPS_API_KEY_HERE` with your actual API key(s).

## Step 3: Rebuild the App

After adding the API keys, you need to rebuild the native apps:

```bash
# For iOS
npx expo prebuild --clean
npx expo run:ios

# For Android
npx expo prebuild --clean
npx expo run:android
```

## Step 4: Verify Configuration

The MapView components in the app are already configured to use Google Maps:
- iOS: Uses `provider="google"` prop
- Android: Uses Google Maps by default

## Security Best Practices

1. **Restrict API Keys**: Always restrict your API keys to specific APIs and platforms
2. **Use Environment Variables**: For production, consider using environment variables instead of hardcoding keys
3. **Monitor Usage**: Set up billing alerts in Google Cloud Console
4. **Rotate Keys**: Regularly rotate API keys for security

## Troubleshooting

### Maps not showing on iOS
- Ensure the API key is correctly set in `app.json`
- Verify Maps SDK for iOS is enabled in Google Cloud Console
- Rebuild the app after adding the API key

### Maps not showing on Android
- Check that the API key is in `app.json` under `android.config.googleMaps.apiKey`
- Verify Maps SDK for Android is enabled
- Rebuild the app

### Web Support
- Web platform uses a placeholder (maps not supported on web)
- This is expected behavior

## Additional Resources

- [Google Maps Platform Documentation](https://developers.google.com/maps/documentation)
- [react-native-maps Documentation](https://github.com/react-native-maps/react-native-maps)
- [Expo Maps Plugin](https://docs.expo.dev/versions/latest/sdk/maps/)

