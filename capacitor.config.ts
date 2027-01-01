import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // (The app ID can't change once the game has been uploaded to a store)
  appId: 'com.jameshyatt.beatracer',
  appName: 'Beat Racer',
  webDir: 'dist-app',
  backgroundColor: '#080510',
  android: { backgroundColor: '#080510' },
};

export default config;
