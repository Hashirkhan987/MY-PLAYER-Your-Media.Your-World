import type { MediaItem, MediaKind } from '../types/media';
import {
  checkBrowserPlaybackSupport,
  createId,
  inferMimeType,
  stripExtension,
} from './formatters';
import { extractAudioMetadata, type AudioTags } from './metadataParser';

interface ProbeResult {
  duration: number;
  width?: number;
  height?: number;
  thumbnailUrl?: string;
}

function probeVideoFile(file: File): Promise<ProbeResult> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
    };

    const finish = (result: ProbeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();
      resolve(result);
    };

    // Never hang on unsupported/corrupted containers
    const timeoutId = window.setTimeout(() => {
      finish({ duration: Number.isFinite(video.duration) ? video.duration : 0 });
    }, 3500);

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || undefined;
      const height = video.videoHeight || undefined;

      if (!width || !height || duration <= 0) {
        finish({ duration, width, height });
        return;
      }

      // Seek to ~12% (max 15s) for a representative frame thumbnail
      const targetTime = Math.min(Math.max(duration * 0.12, 0.4), 15);
      video.currentTime = targetTime;
    };

    video.onseeked = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || undefined;
      const height = video.videoHeight || undefined;

      let thumbnailUrl: string | undefined;
      try {
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          const canvas = document.createElement('canvas');
          const maxW = 480;
          const scale = Math.min(1, maxW / video.videoWidth);
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            thumbnailUrl = canvas.toDataURL('image/jpeg', 0.78);
          }
        }
      } catch {
        thumbnailUrl = undefined;
      }

      finish({ duration, width, height, thumbnailUrl });
    };

    video.onerror = () => {
      finish({ duration: 0 });
    };

    video.src = objectUrl;
  });
}

function probeAudioFile(file: File): Promise<ProbeResult> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';

    let settled = false;
    const cleanup = () => {
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(objectUrl);
    };

    const finish = (result: ProbeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => {
      finish({ duration: 0 });
    }, 3000);

    audio.onloadedmetadata = () => {
      finish({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 });
    };

    audio.onerror = () => {
      finish({ duration: 0 });
    };

    audio.src = objectUrl;
  });
}

export async function buildMediaItemFromFile(
  file: File,
  kind: MediaKind,
  extension: string,
  hasFileHandle = false
): Promise<MediaItem> {
  const mimeType = inferMimeType(extension, file.type);
  const support = checkBrowserPlaybackSupport(kind, mimeType, extension);

  const [probe, audioTags] = await Promise.all([
    kind === 'video' ? probeVideoFile(file) : probeAudioFile(file),
    kind === 'audio' ? extractAudioMetadata(file) : Promise.resolve<AudioTags>({}),
  ]);

  return {
    id: createId(kind === 'video' ? 'vid' : 'aud'),
    name: file.name,
    title: audioTags.title || stripExtension(file.name),
    kind,
    mimeType,
    extension,
    size: file.size,
    duration: probe.duration,
    width: probe.width,
    height: probe.height,
    artist: audioTags.artist,
    album: audioTags.album,
    thumbnailUrl: probe.thumbnailUrl,
    coverArtUrl: audioTags.coverArtUrl,
    playbackPosition: 0,
    addedAt: Date.now(),
    subtitleTracks: [],
    activeSubtitleId: null,
    nativeSupportNote: support.note,
    hasFileHandle,
    hasCachedBlob: false,
  };
}
