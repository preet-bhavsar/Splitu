import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Splittu',
  slug: 'splittu',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'splittu',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.splittu.app',
    associatedDomains: ['applinks:splittu.app'],
    infoPlist: {
      LSApplicationQueriesSchemes: ['upi', 'tez', 'gpay', 'phonepe', 'paytmmp', 'bhim', 'credpay'],
      NSCameraUsageDescription: 'Take a photo of receipts to attach to shared expenses.',
      NSPhotoLibraryUsageDescription: 'Select receipt images or profile photos from your library.',
    },
  },
  android: {
    package: 'com.splittu.app',
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundColor: '#059669',
    },
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          { scheme: 'https', host: 'splittu.app', pathPrefix: '/join' },
          { scheme: 'splittu', host: 'join' },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-image-picker',
      {
        photosPermission: 'Select receipt images or profile photos from your library.',
        cameraPermission: 'Take a photo of receipts to attach to shared expenses.',
      },
    ],
    [
      'expo-notifications',
      {
        color: '#059669',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    router: {
      origin: false,
    },
  },
});
