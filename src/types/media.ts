export type MediaKind = 'video' | 'audio';

export type NavSection =
  | 'home'
  | 'all'
  | 'videos'
  | 'music'
  | 'playlists'
  | 'recent'
  | 'settings';

export type RepeatMode = 'off' | 'all' | 'one';

export type PlaybackSpeed = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;

export type SubtitleSize = 'small' | 'medium' | 'large' | 'xlarge';
export type SubtitleColor = 'white' | 'yellow' | 'cyan' | 'green';
export type SubtitleBackground = 'none' | 'subtle' | 'solid';
export type SubtitlePosition = 'bottom' | 'middle' | 'top';

export interface SubtitleCue {
  id: string;
  startTime: number; // seconds
  endTime: number; // seconds
  text: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  format: 'srt' | 'vtt';
  language?: string;
  cues: SubtitleCue[];
  addedAt: number;
}

export interface MediaItem {
  id: string;
  name: string; // original filename
  title: string; // display title (tag or cleaned filename)
  kind: MediaKind;
  mimeType: string;
  extension: string;
  size: number;
  duration: number; // seconds
  width?: number;
  height?: number;
  artist?: string;
  album?: string;
  thumbnailUrl?: string; // base64 JPEG data URL for video thumbnail
  coverArtUrl?: string; // base64 data URL for audio artwork
  playbackPosition: number; // seconds
  lastPlayedAt?: number;
  addedAt: number;
  subtitleTracks: SubtitleTrack[];
  activeSubtitleId?: string | null;
  nativeSupportNote?: string;
  hasFileHandle?: boolean;
  hasCachedBlob?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  itemIds: string[];
  /** Optional metadata snapshot for exported/imported playlists when items are missing locally */
  trackSnapshots?: Array<{
    id: string;
    name: string;
    title: string;
    kind: MediaKind;
    size?: number;
    duration?: number;
  }>;
  createdAt: number;
  updatedAt: number;
}

export interface SubtitlePreferences {
  enabled: boolean;
  size: SubtitleSize;
  color: SubtitleColor;
  background: SubtitleBackground;
  position: SubtitlePosition;
  delaySeconds: number;
}

export interface PlayerSettings {
  theme: 'dark' | 'light';
  defaultSpeed: PlaybackSpeed;
  rememberPosition: boolean;
  keyboardShortcutsEnabled: boolean;
  defaultVolume: number;
  autoplayNext: boolean;
  subtitles: SubtitlePreferences;
}

export interface ToastNotification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description?: string;
}

export type SortOption = 'recentAdded' | 'recentPlayed' | 'nameAsc' | 'durationDesc' | 'sizeDesc';
