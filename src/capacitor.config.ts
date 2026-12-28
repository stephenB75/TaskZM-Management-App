import type { CapacitorConfig } from '@capacitor/cli';
import {
  MOBILE_APP_ID,
  MOBILE_NOTIFICATION_SMALL_ICON,
  MOBILE_NOTIFICATION_ICON_COLOR,
  MOBILE_PRODUCTION_WEB_URL,
  MOBILE_USE_CLOUD_WEB_APP,
} from './lib/mobile-constants';

const config: CapacitorConfig = {
  appId: MOBILE_APP_ID,
  appName: 'TaskZM',
  webDir: 'dist',
  server: {
    ...(MOBILE_USE_CLOUD_WEB_APP
      ? {
          url: MOBILE_PRODUCTION_WEB_URL,
          cleartext: false,
        }
      : {}),
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      launchShowDuration: 0,
      backgroundColor: '#ffffff',
    },
    Keyboard: {
      resize: 'body',
    },
    LocalNotifications: {
      smallIcon: MOBILE_NOTIFICATION_SMALL_ICON,
      iconColor: MOBILE_NOTIFICATION_ICON_COLOR,
      sound: 'default',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
