import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myplayer.app',
  appName: 'MY PLAYER',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#06070B',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#06070B',
    },
  },
};

export default config;
