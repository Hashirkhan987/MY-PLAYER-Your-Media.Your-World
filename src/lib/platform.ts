export type RuntimePlatform = 'web' | 'capacitor-android' | 'tauri-windows' | 'tauri-other';

interface CapacitorWindow {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
  __TAURI_INTERNALS__?: unknown;
  __TAURI__?: unknown;
}

export function detectRuntimePlatform(): RuntimePlatform {
  if (typeof window === 'undefined') return 'web';
  const w = window as unknown as CapacitorWindow;

  if (w.Capacitor?.isNativePlatform?.()) {
    const p = w.Capacitor.getPlatform?.();
    if (p === 'android') return 'capacitor-android';
  }

  if (w.__TAURI_INTERNALS__ || w.__TAURI__) {
    const ua = navigator.userAgent.toLowerCase();
    return ua.includes('windows') ? 'tauri-windows' : 'tauri-other';
  }

  return 'web';
}

export function getPlatformCapabilities() {
  const platform = detectRuntimePlatform();
  const hasFileSystemAccess =
    typeof window !== 'undefined' && 'showOpenFilePicker' in window;
  const hasPiP =
    typeof document !== 'undefined' && Boolean(document.pictureInPictureEnabled);
  const hasMediaSession =
    typeof navigator !== 'undefined' && 'mediaSession' in navigator;

  return {
    platform,
    hasFileSystemAccess,
    hasPiP,
    hasMediaSession,
    platformLabel:
      platform === 'capacitor-android'
        ? 'Android (Capacitor)'
        : platform === 'tauri-windows'
          ? 'Windows Desktop (Tauri)'
          : platform === 'tauri-other'
            ? 'Desktop App (Tauri)'
            : 'Web Browser',
  };
}
