import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.tabinator.app',
  appName: 'Tabinator',
  webDir: 'www',
  server: {
    // Use this during development to connect to the Vite dev server on device
    // Comment out for production builds
    // url: 'http://YOUR_LOCAL_IP:5173',
    // cleartext: true,
  },
  plugins: {
    // Microphone is accessed via getUserMedia (Web Audio API) — no plugin needed.
    // Declare the permission in AndroidManifest.xml / Info.plist instead.
    Filesystem: {},
  },
  android: {
    // Required for HTTPS + cleartext in dev
    allowMixedContent: true,
  },
  ios: {
    // Scroll behavior on iOS
    contentInset: 'automatic',
  },
}

export default config
