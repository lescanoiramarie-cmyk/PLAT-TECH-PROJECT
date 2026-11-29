import type { CapacitorConfig } from '@capacitor/core';

const SERVER_URL = process.env.CAPACITOR_SERVER_URL || 'https://YOUR-APP.onrender.com';

const config: CapacitorConfig = {
  appId: 'com.adoptdontshop.app',
  appName: 'Pawdoption',

  // Live-URL mode: point WebView at the deployed site
  // This avoids the need for static export and supports all dynamic routes
  server: {
    // Set CAPACITOR_SERVER_URL to the deployed address before building the app
    url: SERVER_URL,
    cleartext: false, // HTTPS only
    allowNavigation: [new URL(SERVER_URL).hostname],
  },

  // Android native project lives under mobile/android
  android: {
    path: 'mobile/android',
  },

  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 2000,
      androidSplashResourceName: 'splash',
      backgroundColor: '#FFF8F0', // playful-cream
      showSpinner: false,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#FFF8F0',
      overlaysWebView: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    Keyboard: {
      resize: 'ionic',
    },
  },
};

export default config;

