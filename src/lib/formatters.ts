import type { MediaKind } from '../types/media';

const VIDEO_EXTENSIONS = new Set([
  'mp4',
  'webm',
  'm4v',
  'mov',
  'ogv',
  'mkv',
  'avi',
  'wmv',
  'flv',
  'ts',
  'm2ts',
  '3gp',
]);

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'aac',
  'm4a',
  'ogg',
  'oga',
  'opus',
  'flac',
  'wma',
  'aiff',
  'weba',
]);

const SUBTITLE_EXTENSIONS = new Set(['srt', 'vtt']);
const UNSUPPORTED_SUBTITLE_EXTENSIONS = new Set(['ass', 'ssa', 'sub', 'idx', 'smi']);

export const NATIVE_CONTAINER_EXTENSIONS = new Set(['mkv', 'avi', 'wmv', 'flv', 'ts', 'm2ts']);

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx === -1 || idx === filename.length - 1) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function stripExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0) return filename;
  return filename.slice(0, idx);
}

export function classifyFile(
  file: File
): { kind: MediaKind | 'subtitle' | 'unsupported-subtitle' | 'unknown'; extension: string } {
  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();

  if (SUBTITLE_EXTENSIONS.has(ext) || mime === 'text/vtt' || mime === 'application/x-subrip') {
    return { kind: 'subtitle', extension: ext };
  }
  if (UNSUPPORTED_SUBTITLE_EXTENSIONS.has(ext)) {
    return { kind: 'unsupported-subtitle', extension: ext };
  }
  if (VIDEO_EXTENSIONS.has(ext) || mime.startsWith('video/')) {
    return { kind: 'video', extension: ext || 'video' };
  }
  if (AUDIO_EXTENSIONS.has(ext) || mime.startsWith('audio/')) {
    return { kind: 'audio', extension: ext || 'audio' };
  }
  return { kind: 'unknown', extension: ext };
}

export function inferMimeType(extension: string, originalMime: string): string {
  if (originalMime && originalMime.trim().length > 0) return originalMime;
  const map: Record<string, string> = {
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    webm: 'video/webm',
    ogv: 'video/ogg',
    mov: 'video/quicktime',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    wmv: 'video/x-ms-wmv',
    flv: 'video/x-flv',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    aac: 'audio/aac',
    m4a: 'audio/mp4',
    ogg: 'audio/ogg',
    oga: 'audio/ogg',
    opus: 'audio/opus',
    flac: 'audio/flac',
  };
  return map[extension.toLowerCase()] || 'application/octet-stream';
}

export function checkBrowserPlaybackSupport(kind: MediaKind, mimeType: string, extension: string): {
  canPlay: boolean;
  confidence: 'probably' | 'maybe' | 'unlikely';
  note?: string;
} {
  if (typeof document === 'undefined') {
    return { canPlay: true, confidence: 'maybe' };
  }
  const el = document.createElement(kind === 'video' ? 'video' : 'audio');
  const resolvedMime = inferMimeType(extension, mimeType);
  const support = el.canPlayType(resolvedMime);

  if (support === 'probably') {
    return { canPlay: true, confidence: 'probably' };
  }
  if (support === 'maybe') {
    return { canPlay: true, confidence: 'maybe' };
  }

  // Some browsers return '' for video/x-matroska even when H.264/AAC inside MKV plays
  if (extension === 'mkv') {
    return {
      canPlay: true,
      confidence: 'unlikely',
      note: 'MKV container playback depends on browser codec support; H.265/AC-3 requires native Capacitor (ExoPlayer) or Tauri (FFmpeg/GStreamer) builds.',
    };
  }

  if (NATIVE_CONTAINER_EXTENSIONS.has(extension)) {
    return {
      canPlay: false,
      confidence: 'unlikely',
      note: `${extension.toUpperCase()} containers require native playback engines available in MY PLAYER Android (Capacitor + ExoPlayer) or Windows (Tauri + native media backend).`,
    };
  }

  return {
    canPlay: Boolean(support),
    confidence: 'unlikely',
    note: `Your current browser reports limited support for ${extension.toUpperCase() || resolvedMime}.`,
  };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value < 10 && idx > 0 ? value.toFixed(1) : Math.round(value)} ${units[idx]}`;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
