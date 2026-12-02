import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderOpen,
  ListMusic,
  Moon,
  Sun,
  UploadCloud,
} from 'lucide-react';
import type {
  MediaItem,
  NavSection,
  PlaybackSpeed,
  PlayerSettings,
  Playlist,
  RepeatMode,
  SubtitlePreferences,
  SubtitleTrack,
  ToastNotification,
} from './types/media';
import {
  classifyFile,
  createId,
  stripExtension,
} from './lib/formatters';
import { buildMediaItemFromFile } from './lib/mediaProbe';
import { parseSubtitleFile, serializeSubtitleTrack } from './lib/subtitleParser';
import {
  clearAllLibraryData,
  DEFAULT_SETTINGS,
  deleteMediaItem,
  deletePlaylist,
  getAllMediaItems,
  getAllPlaylists,
  getCachedMediaBlob,
  getFileHandle,
  getSettings,
  saveFileHandle,
  saveMediaItem,
  savePlaylist,
  saveSettings,
  tryCacheMediaBlob,
} from './lib/db';
import { usePWAInstall } from './hooks/usePWAInstall';
import { Sidebar } from './components/Sidebar';
import { MobileBottomBar, MobileTopBar } from './components/MobileNav';
import { MediaPlayerStage } from './components/MediaPlayerStage';
import { MiniPlayerBar } from './components/MiniPlayerBar';
import { QueuePanel } from './components/QueuePanel';
import { HomeView } from './components/HomeView';
import { MediaLibraryView } from './components/MediaLibraryView';
import { PlaylistsView } from './components/PlaylistsView';
import { SettingsView } from './components/SettingsView';
import { DownloadPlayerModal } from './components/DownloadPlayerModal';
import {
  AddToPlaylistModal,
  ConfirmDialog,
  PlaylistFormModal,
  RelinkModal,
  ShortcutsModal,
  ToastStack,
} from './components/Dialogs';

const SPEEDS: PlaybackSpeed[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface FilePickerAcceptType {
  description?: string;
  accept: Record<string, string[]>;
}

interface PickerWindow extends Window {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: FilePickerAcceptType[];
  }) => Promise<FileSystemFileHandle[]>;
}

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [settings, setSettings] = useState<PlayerSettings>(DEFAULT_SETTINGS);
  const [searchQuery, setSearchQuery] = useState('');

  // Playback state
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeObjectUrl, setActiveObjectUrl] = useState<string | null>(null);
  const [needsRelink, setNeedsRelink] = useState(false);
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(true);
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(DEFAULT_SETTINGS.defaultVolume);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(DEFAULT_SETTINGS.defaultSpeed);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Modals & Toasts
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [playlistModal, setPlaylistModal] = useState<{
    open: boolean;
    mode: 'create' | 'rename';
    playlist?: Playlist;
    seedItemIds?: string[];
  }>({ open: false, mode: 'create' });
  const [addToPlaylistItem, setAddToPlaylistItem] = useState<MediaItem | null>(null);
  const [relinkPromptItem, setRelinkPromptItem] = useState<MediaItem | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const pwaInstall = usePWAInstall();
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    onConfirm: () => {},
  });

  // Refs for file streaming & avoiding memory leaks
  const fileMapRef = useRef<Map<string, File>>(new Map());
  const activeUrlRef = useRef<string | null>(null);
  const mediaElRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const subtitleInputRef = useRef<HTMLInputElement>(null);
  const subtitleTargetItemIdRef = useRef<string | null>(null);
  const relinkInputRef = useRef<HTMLInputElement>(null);
  const relinkTargetItemRef = useRef<MediaItem | null>(null);
  const lastSavedPosTimeRef = useRef<number>(0);

  const pushToast = useCallback(
    (type: ToastNotification['type'], title: string, description?: string) => {
      const id = createId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // Hydrate IndexedDB on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [loadedMedia, loadedPlaylists, loadedSettings] = await Promise.all([
        getAllMediaItems(),
        getAllPlaylists(),
        getSettings(),
      ]);
      if (cancelled) return;
      loadedMedia.sort((a, b) => b.addedAt - a.addedAt);
      loadedPlaylists.sort((a, b) => b.updatedAt - a.updatedAt);
      setMediaItems(loadedMedia);
      setPlaylists(loadedPlaylists);
      setSettings(loadedSettings);
      setSpeed(loadedSettings.defaultSpeed);
      setVolume(loadedSettings.defaultVolume);
      setIsReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Cleanup active Object URL on unmount
  useEffect(() => {
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }
    };
  }, []);

  const mediaMap = useMemo(() => {
    const map = new Map<string, MediaItem>();
    mediaItems.forEach((m) => map.set(m.id, m));
    return map;
  }, [mediaItems]);

  const activeItem = useMemo(
    () => (activeItemId ? mediaMap.get(activeItemId) || null : null),
    [activeItemId, mediaMap]
  );

  const queueItems = useMemo(
    () => queueIds.map((id) => mediaMap.get(id)).filter((x): x is MediaItem => Boolean(x)),
    [queueIds, mediaMap]
  );

  const updateSettings = useCallback((patch: Partial<PlayerSettings>) => {
    setSettings((prev) => {
      const next: PlayerSettings = {
        ...prev,
        ...patch,
        subtitles: {
          ...prev.subtitles,
          ...(patch.subtitles || {}),
        },
      };
      saveSettings(next).catch(() => {});
      return next;
    });
  }, []);

  // Persist current playback position safely
  const persistPlaybackPosition = useCallback(
    (itemId: string, time: number) => {
      if (!settings.rememberPosition) return;
      setMediaItems((prev) =>
        prev.map((m) => {
          if (m.id !== itemId) return m;
          const updated: MediaItem = {
            ...m,
            playbackPosition: time,
            lastPlayedAt: Date.now(),
          };
          saveMediaItem(updated).catch(() => {});
          return updated;
        })
      );
    },
    [settings.rememberPosition]
  );

  // Load and start playing a MediaItem
  const loadAndPlayItem = useCallback(
    async (item: MediaItem, overrideFile?: File) => {
      setMediaError(null);
      setNeedsRelink(false);

      // Save position of outgoing item before switching
      if (activeItemId && activeItemId !== item.id && mediaElRef.current) {
        persistPlaybackPosition(activeItemId, mediaElRef.current.currentTime || 0);
      }

      // Revoke previous object URL immediately
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }

      let fileOrBlob: File | Blob | undefined = overrideFile || fileMapRef.current.get(item.id);

      if (!fileOrBlob && item.hasFileHandle) {
        const handle = await getFileHandle(item.id);
        if (handle) {
          try {
            const fsHandle = handle as FileSystemFileHandle & {
              queryPermission?: (opts: { mode: 'read' }) => Promise<PermissionState>;
              requestPermission?: (opts: { mode: 'read' }) => Promise<PermissionState>;
            };
            let perm = fsHandle.queryPermission
              ? await fsHandle.queryPermission({ mode: 'read' })
              : 'granted';
            if (perm !== 'granted' && fsHandle.requestPermission) {
              perm = await fsHandle.requestPermission({ mode: 'read' });
            }
            if (perm === 'granted') {
              const f = await handle.getFile();
              fileMapRef.current.set(item.id, f);
              fileOrBlob = f;
            }
          } catch {
            fileOrBlob = undefined;
          }
        }
      }

      if (!fileOrBlob) {
        fileOrBlob = await getCachedMediaBlob(item.id);
      }

      const now = Date.now();
      setMediaItems((prev) =>
        prev.map((m) => {
          if (m.id !== item.id) return m;
          const updated = { ...m, lastPlayedAt: now };
          saveMediaItem(updated).catch(() => {});
          return updated;
        })
      );

      setActiveItemId(item.id);
      setIsPlayerExpanded(true);
      setCurrentTime(settings.rememberPosition ? item.playbackPosition : 0);
      setDuration(item.duration);

      if (!fileOrBlob) {
        setActiveObjectUrl(null);
        setNeedsRelink(true);
        setIsPlaying(false);
        return;
      }

      const nextUrl = URL.createObjectURL(fileOrBlob);
      activeUrlRef.current = nextUrl;
      setActiveObjectUrl(nextUrl);

      // Trigger playback once element mounts & loads src
      window.setTimeout(() => {
        const el = mediaElRef.current;
        if (el) {
          el.play().catch(() => {
            // Autoplay might be prevented if not triggered by user gesture
          });
        }
      }, 60);
    },
    [activeItemId, persistPlaybackPosition, settings.rememberPosition]
  );

  const playItem = useCallback(
    (item: MediaItem) => {
      const existingIdx = queueIds.indexOf(item.id);
      if (existingIdx !== -1) {
        setQueueIndex(existingIdx);
      } else {
        // Put item into queue alongside similar items if queue was empty, or prepend/append cleanly
        setQueueIds((prev) => {
          const next = [...prev, item.id];
          setQueueIndex(next.length - 1);
          return next;
        });
      }
      loadAndPlayItem(item);
    },
    [queueIds, loadAndPlayItem]
  );

  const handleNext = useCallback(() => {
    if (queueItems.length === 0) return;
    if (repeatMode === 'one' && activeItem) {
      if (mediaElRef.current) {
        mediaElRef.current.currentTime = 0;
        mediaElRef.current.play().catch(() => {});
      }
      return;
    }

    let nextIdx = queueIndex + 1;
    if (shuffle && queueItems.length > 1) {
      let rand = Math.floor(Math.random() * queueItems.length);
      if (rand === queueIndex) rand = (rand + 1) % queueItems.length;
      nextIdx = rand;
    } else if (nextIdx >= queueItems.length) {
      if (repeatMode === 'all') {
        nextIdx = 0;
      } else {
        setIsPlaying(false);
        return;
      }
    }

    const target = queueItems[nextIdx];
    if (target) {
      setQueueIndex(nextIdx);
      loadAndPlayItem(target);
    }
  }, [queueItems, repeatMode, activeItem, queueIndex, shuffle, loadAndPlayItem]);

  const handlePrev = useCallback(() => {
    if (mediaElRef.current && mediaElRef.current.currentTime > 4) {
      mediaElRef.current.currentTime = 0;
      return;
    }
    if (queueItems.length === 0) return;
    let prevIdx = queueIndex - 1;
    if (prevIdx < 0) {
      if (repeatMode === 'all') prevIdx = queueItems.length - 1;
      else return;
    }
    const target = queueItems[prevIdx];
    if (target) {
      setQueueIndex(prevIdx);
      loadAndPlayItem(target);
    }
  }, [queueItems, queueIndex, repeatMode, loadAndPlayItem]);

  const handleTogglePlay = useCallback(() => {
    const el = mediaElRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  const handleSeek = useCallback((time: number) => {
    const el = mediaElRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, time);
    setCurrentTime(el.currentTime);
  }, []);

  const handleVolumeChange = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      setVolume(clamped);
      if (clamped > 0 && muted) setMuted(false);
      updateSettings({ defaultVolume: clamped });
    },
    [muted, updateSettings]
  );

  // Media Session API Integration (lockscreen & hardware media keys)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !activeItem) return;
    try {
      const artwork: MediaImage[] = [];
      const artSrc = activeItem.coverArtUrl || activeItem.thumbnailUrl;
      if (artSrc) {
        artwork.push({ src: artSrc, sizes: '512x512', type: 'image/jpeg' });
      }
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeItem.title,
        artist: activeItem.artist || 'MY PLAYER',
        album: activeItem.album || 'Local Library',
        artwork,
      });

      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

      navigator.mediaSession.setActionHandler('play', () => {
        mediaElRef.current?.play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        mediaElRef.current?.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => handlePrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => handleNext());
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset || 10;
        handleSeek((mediaElRef.current?.currentTime || 0) - offset);
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset || 10;
        handleSeek((mediaElRef.current?.currentTime || 0) + offset);
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') handleSeek(details.seekTime);
      });
    } catch {
      // Ignore if MediaSession throws on older webviews
    }
  }, [activeItem, isPlaying, handlePrev, handleNext, handleSeek]);

  // Update Media Session position state smoothly
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator) ||
      !navigator.mediaSession.setPositionState ||
      !activeItem
    ) {
      return;
    }
    const dur = duration || activeItem.duration;
    if (dur > 0 && Number.isFinite(dur) && currentTime <= dur) {
      try {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: speed,
          position: Math.max(0, currentTime),
        });
      } catch {
        // ignore
      }
    }
  }, [activeItem, currentTime, duration, speed]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (!settings.keyboardShortcutsEnabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (!activeItem) return;

      const key = e.key.toLowerCase();
      if (e.key === ' ' || key === 'k') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowLeft' || key === 'j') {
        e.preventDefault();
        handleSeek(currentTime - 10);
      } else if (e.key === 'ArrowRight' || key === 'l') {
        e.preventDefault();
        handleSeek(currentTime + 10);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleVolumeChange(volume + 0.08);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleVolumeChange(volume - 0.08);
      } else if (key === 'm') {
        e.preventDefault();
        setMuted((v) => !v);
      } else if (key === 'c') {
        e.preventDefault();
        updateSettings({
          subtitles: { ...settings.subtitles, enabled: !settings.subtitles.enabled },
        });
      } else if (e.key === '[') {
        e.preventDefault();
        const idx = SPEEDS.indexOf(speed);
        if (idx > 0) setSpeed(SPEEDS[idx - 1]);
      } else if (e.key === ']') {
        e.preventDefault();
        const idx = SPEEDS.indexOf(speed);
        if (idx < SPEEDS.length - 1) setSpeed(SPEEDS[idx + 1]);
      } else if (key === 'n') {
        e.preventDefault();
        handleNext();
      } else if (key === 'b') {
        e.preventDefault();
        handlePrev();
      } else if (key === 'f' && activeItem.kind === 'video') {
        e.preventDefault();
        const vid = mediaElRef.current;
        if (vid?.parentElement) {
          if (!document.fullscreenElement) {
            vid.parentElement.requestFullscreen().catch(() => {});
          } else {
            document.exitFullscreen().catch(() => {});
          }
        }
      } else if (key === 'p' && activeItem.kind === 'video') {
        e.preventDefault();
        const vid = mediaElRef.current;
        if (vid instanceof HTMLVideoElement && document.pictureInPictureEnabled) {
          if (document.pictureInPictureElement) {
            document.exitPictureInPicture().catch(() => {});
          } else {
            vid.requestPictureInPicture().catch(() => {});
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settings.keyboardShortcutsEnabled,
    settings.subtitles,
    activeItem,
    currentTime,
    volume,
    speed,
    handleTogglePlay,
    handleSeek,
    handleVolumeChange,
    handleNext,
    handlePrev,
    updateSettings,
  ]);

  // Process imported files (videos, audio, and subtitles)
  const ingestFiles = useCallback(
    async (entries: Array<{ file: File; handle?: FileSystemFileHandle }>) => {
      if (entries.length === 0) return;
      setIsImporting(true);

      const newItems: MediaItem[] = [];
      const subtitleFiles: File[] = [];
      const skippedNames: string[] = [];

      for (const { file, handle } of entries) {
        const { kind, extension } = classifyFile(file);

        if (kind === 'subtitle') {
          subtitleFiles.push(file);
          continue;
        }
        if (kind === 'unsupported-subtitle') {
          pushToast(
            'warning',
            `Unsupported subtitle format (.${extension})`,
            `"${file.name}" cannot be loaded. Please use .srt or .vtt files.`
          );
          continue;
        }
        if (kind === 'unknown') {
          skippedNames.push(file.name);
          continue;
        }

        // Check duplicate by name + size
        const existing = mediaItems.find(
          (m) => m.name === file.name && m.size === file.size
        );
        if (existing) {
          fileMapRef.current.set(existing.id, file);
          if (handle) {
            await saveFileHandle(existing.id, handle);
          }
          continue;
        }

        const built = await buildMediaItemFromFile(file, kind, extension, Boolean(handle));
        fileMapRef.current.set(built.id, file);

        if (handle) {
          await saveFileHandle(built.id, handle);
        } else {
          const cached = await tryCacheMediaBlob(built.id, file);
          built.hasCachedBlob = cached;
        }

        await saveMediaItem(built);
        newItems.push(built);
      }

      // Attach any dropped/imported subtitle files to matching videos or active video
      let attachedSubs = 0;
      const allKnownVideos = [
        ...newItems.filter((i) => i.kind === 'video'),
        ...mediaItems.filter((i) => i.kind === 'video'),
      ];

      for (const subFile of subtitleFiles) {
        const parsed = await parseSubtitleFile(subFile);
        if (parsed.error || !parsed.track) {
          pushToast('error', 'Subtitle Import Failed', parsed.error);
          continue;
        }

        const baseName = stripExtension(subFile.name).toLowerCase();
        const targetVideo =
          allKnownVideos.find((v) => stripExtension(v.name).toLowerCase() === baseName) ||
          (activeItem?.kind === 'video' ? activeItem : undefined) ||
          allKnownVideos[0];

        if (!targetVideo) {
          pushToast(
            'info',
            'No video found for subtitle',
            `Import a video first, then attach "${subFile.name}".`
          );
          continue;
        }

        targetVideo.subtitleTracks = [...targetVideo.subtitleTracks, parsed.track];
        targetVideo.activeSubtitleId = parsed.track.id;
        await saveMediaItem(targetVideo);
        attachedSubs += 1;
      }

      if (newItems.length > 0 || attachedSubs > 0) {
        setMediaItems((prev) => {
          const updatedIds = new Set(newItems.map((n) => n.id));
          const merged = prev.map((old) => {
            const match = allKnownVideos.find((v) => v.id === old.id);
            return match ? { ...match } : old;
          });
          return [...newItems, ...merged.filter((m) => !updatedIds.has(m.id))];
        });
      }

      if (skippedNames.length > 0) {
        pushToast(
          'warning',
          `Skipped ${skippedNames.length} unsupported file(s)`,
          `${skippedNames.slice(0, 2).join(', ')}${skippedNames.length > 2 ? '…' : ''}`
        );
      }

      if (newItems.length > 0) {
        pushToast(
          'success',
          `Imported ${newItems.length} media ${newItems.length === 1 ? 'file' : 'files'}`,
          attachedSubs > 0 ? `Attached ${attachedSubs} subtitle track(s).` : undefined
        );
        // Auto-play first newly imported item if nothing is currently playing
        if (!activeItemId && newItems.length > 0) {
          const first = newItems[0];
          setQueueIds(newItems.map((i) => i.id));
          setQueueIndex(0);
          loadAndPlayItem(first, fileMapRef.current.get(first.id));
        }
      } else if (attachedSubs > 0) {
        pushToast('success', `Attached ${attachedSubs} subtitle track(s)`);
      }

      setIsImporting(false);
    },
    [mediaItems, activeItem, activeItemId, loadAndPlayItem, pushToast]
  );

  // Open Media Picker (File System Access API with fallback <input>)
  const handleOpenMedia = useCallback(async () => {
    const pickerWin = window as PickerWindow;
    if (typeof pickerWin.showOpenFilePicker === 'function') {
      try {
        const handles = await pickerWin.showOpenFilePicker({
          multiple: true,
          types: [
            {
              description: 'Media & Subtitles',
              accept: {
                'video/*': ['.mp4', '.webm', '.mkv', '.mov', '.avi', '.m4v', '.ogv'],
                'audio/*': ['.mp3', '.wav', '.aac', '.m4a', '.ogg', '.flac', '.opus'],
                'text/vtt': ['.vtt'],
                'application/x-subrip': ['.srt'],
              },
            },
          ],
        });
        const entries = await Promise.all(
          handles.map(async (handle) => ({
            file: await handle.getFile(),
            handle,
          }))
        );
        await ingestFiles(entries);
        return;
      } catch (err) {
        // User cancelled picker
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    fileInputRef.current?.click();
  }, [ingestFiles]);

  // Attach subtitle directly to a specific video item
  const handleImportSubtitleForItem = useCallback((itemId: string) => {
    subtitleTargetItemIdRef.current = itemId;
    subtitleInputRef.current?.click();
  }, []);

  const handleSubtitleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.currentTarget.value = '';
    const targetId = subtitleTargetItemIdRef.current;
    if (!files.length || !targetId) return;

    const targetItem = mediaItems.find((m) => m.id === targetId);
    if (!targetItem) return;

    const addedTracks = [];
    for (const f of files) {
      const { track, error } = await parseSubtitleFile(f);
      if (error || !track) {
        pushToast('error', 'Subtitle Error', error);
      } else {
        addedTracks.push(track);
      }
    }

    if (addedTracks.length > 0) {
      const updated: MediaItem = {
        ...targetItem,
        subtitleTracks: [...targetItem.subtitleTracks, ...addedTracks],
        activeSubtitleId: addedTracks[addedTracks.length - 1].id,
      };
      await saveMediaItem(updated);
      setMediaItems((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      updateSettings({ subtitles: { ...settings.subtitles, enabled: true } });
      pushToast('success', `Loaded ${addedTracks.length} subtitle track(s)`);
    }
  };

  // Relink missing local file for an existing item
  const handleRelinkItem = useCallback((item: MediaItem) => {
    relinkTargetItemRef.current = item;
    setRelinkPromptItem(item);
  }, []);

  // Download a local media item copy to device Downloads
  const handleDownloadMediaItem = useCallback(
    async (item: MediaItem) => {
      let fileOrBlob: File | Blob | undefined = fileMapRef.current.get(item.id);
      if (!fileOrBlob && item.hasFileHandle) {
        const handle = await getFileHandle(item.id);
        if (handle) {
          try {
            fileOrBlob = await handle.getFile();
          } catch {
            fileOrBlob = undefined;
          }
        }
      }
      if (!fileOrBlob) {
        fileOrBlob = await getCachedMediaBlob(item.id);
      }

      if (!fileOrBlob) {
        handleRelinkItem(item);
        pushToast(
          'info',
          'Locate file to download',
          `Please re-select "${item.name}" so MY PLAYER can save a copy.`
        );
        return;
      }

      const url = URL.createObjectURL(fileOrBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast('success', `Downloading "${item.name}"`);
    },
    [handleRelinkItem, pushToast]
  );

  // Download a subtitle track (.srt or .vtt)
  const handleDownloadSubtitleTrack = useCallback(
    (track: SubtitleTrack) => {
      const content = serializeSubtitleTrack(track);
      const mime = track.format === 'vtt' ? 'text/vtt' : 'application/x-subrip';
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${track.label}.${track.format}`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast('success', `Downloaded "${track.label}.${track.format}"`);
    },
    [pushToast]
  );

  const triggerRelinkPicker = async (item: MediaItem) => {
    setRelinkPromptItem(null);
    const pickerWin = window as PickerWindow;
    if (typeof pickerWin.showOpenFilePicker === 'function') {
      try {
        const [handle] = await pickerWin.showOpenFilePicker({ multiple: false });
        if (!handle) return;
        const file = await handle.getFile();
        fileMapRef.current.set(item.id, file);
        await saveFileHandle(item.id, handle);
        const updated = { ...item, hasFileHandle: true };
        await saveMediaItem(updated);
        setMediaItems((prev) => prev.map((m) => (m.id === item.id ? updated : m)));
        loadAndPlayItem(updated, file);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    relinkInputRef.current?.click();
  };

  // Window Drag & Drop Support
  useEffect(() => {
    let dragCounter = 0;

    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        dragCounter += 1;
        setIsDraggingOver(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        dragCounter = Math.max(0, dragCounter - 1);
        if (dragCounter === 0) setIsDraggingOver(false);
      }
    };
    const onDrop = (e: DragEvent) => {
      if (e.dataTransfer?.files?.length) {
        e.preventDefault();
        dragCounter = 0;
        setIsDraggingOver(false);
        const files = Array.from(e.dataTransfer.files).map((file) => ({ file }));
        ingestFiles(files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [ingestFiles]);

  // Playlist Actions
  const handleCreateOrRenamePlaylist = async (name: string, description: string) => {
    const now = Date.now();
    if (playlistModal.mode === 'create') {
      const seedIds = playlistModal.seedItemIds || [];
      const pl: Playlist = {
        id: createId('pl'),
        name,
        description: description || undefined,
        itemIds: seedIds,
        createdAt: now,
        updatedAt: now,
      };
      await savePlaylist(pl);
      setPlaylists((prev) => [pl, ...prev]);
      pushToast('success', `Playlist "${name}" created`);
    } else if (playlistModal.playlist) {
      const updated: Playlist = {
        ...playlistModal.playlist,
        name,
        description: description || undefined,
        updatedAt: now,
      };
      await savePlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      pushToast('success', `Playlist renamed to "${name}"`);
    }
    setPlaylistModal({ open: false, mode: 'create' });
  };

  const handlePlayPlaylist = (playlist: Playlist, shufflePlay = false) => {
    const validIds = playlist.itemIds.filter((id) => mediaMap.has(id));
    if (validIds.length === 0) {
      pushToast('warning', 'No playable tracks', 'The tracks in this playlist are not in your current local library.');
      return;
    }
    const ordered = [...validIds];
    if (shufflePlay) {
      for (let i = ordered.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      }
      setShuffle(true);
    }
    setQueueIds(ordered);
    setQueueIndex(0);
    const first = mediaMap.get(ordered[0]);
    if (first) loadAndPlayItem(first);
  };

  const handleExportPlaylistJson = (playlist: Playlist) => {
    const payload = {
      app: 'MY PLAYER',
      version: 1,
      exportedAt: new Date().toISOString(),
      playlist: {
        name: playlist.name,
        description: playlist.description,
        tracks: playlist.itemIds.map((id) => {
          const item = mediaMap.get(id);
          const snap = playlist.trackSnapshots?.find((s) => s.id === id);
          return {
            id,
            name: item?.name || snap?.name || id,
            title: item?.title || snap?.title || 'Unknown Track',
            kind: item?.kind || snap?.kind || 'audio',
            size: item?.size || snap?.size,
            duration: item?.duration || snap?.duration,
          };
        }),
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name.replace(/[^a-z0-9_-]+/gi, '_')}_playlist.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Exported playlist JSON');
  };

  const handleExportPlaylistM3u = (playlist: Playlist) => {
    const lines = ['#EXTM3U', `#PLAYLIST:${playlist.name}`];
    playlist.itemIds.forEach((id) => {
      const item = mediaMap.get(id);
      if (item) {
        const dur = Math.round(item.duration || -1);
        lines.push(`#EXTINF:${dur},${item.artist ? `${item.artist} - ` : ''}${item.title}`);
        lines.push(item.name);
      }
    });
    const blob = new Blob([lines.join('\n')], { type: 'audio/x-mpegurl' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${playlist.name.replace(/[^a-z0-9_-]+/gi, '_')}.m3u8`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Exported M3U8 playlist');
  };

  const handleImportPlaylistJson = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const plData = parsed?.playlist;
      if (!plData || typeof plData.name !== 'string' || !Array.isArray(plData.tracks)) {
        pushToast('error', 'Invalid playlist file', 'Expected a MY PLAYER JSON playlist format.');
        return;
      }

      const matchedIds: string[] = [];
      const snapshots: Playlist['trackSnapshots'] = [];

      for (const tr of plData.tracks) {
        if (!tr || typeof tr.name !== 'string') continue;
        const localMatch = mediaItems.find(
          (m) => m.name === tr.name && (!tr.size || m.size === tr.size)
        );
        const resolvedId = localMatch ? localMatch.id : String(tr.id || createId('missing'));
        matchedIds.push(resolvedId);
        snapshots.push({
          id: resolvedId,
          name: tr.name,
          title: typeof tr.title === 'string' ? tr.title : tr.name,
          kind: tr.kind === 'video' ? 'video' : 'audio',
          size: typeof tr.size === 'number' ? tr.size : undefined,
          duration: typeof tr.duration === 'number' ? tr.duration : undefined,
        });
      }

      const now = Date.now();
      const imported: Playlist = {
        id: createId('pl'),
        name: plData.name.slice(0, 80),
        description: typeof plData.description === 'string' ? plData.description.slice(0, 160) : undefined,
        itemIds: matchedIds,
        trackSnapshots: snapshots,
        createdAt: now,
        updatedAt: now,
      };
      await savePlaylist(imported);
      setPlaylists((prev) => [imported, ...prev]);
      pushToast('success', `Imported playlist "${imported.name}"`);
    } catch {
      pushToast('error', 'Failed to import playlist', 'The selected JSON file could not be parsed.');
    }
  };

  const counts = useMemo(
    () => ({
      all: mediaItems.length,
      videos: mediaItems.filter((m) => m.kind === 'video').length,
      music: mediaItems.filter((m) => m.kind === 'audio').length,
      playlists: playlists.length,
      recent: mediaItems.filter((m) => Boolean(m.lastPlayedAt)).length,
    }),
    [mediaItems, playlists]
  );

  const pageTitle =
    activeSection === 'home'
      ? 'MY PLAYER'
      : activeSection === 'all'
        ? 'All Media'
        : activeSection === 'videos'
          ? 'Videos'
          : activeSection === 'music'
            ? 'Music'
            : activeSection === 'playlists'
              ? 'Playlists'
              : activeSection === 'recent'
                ? 'Recently Played'
                : 'Settings';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#06070B] dark:text-slate-100 overflow-x-hidden">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,audio/*,.mkv,.avi,.flac,.srt,.vtt"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []).map((file) => ({ file }));
          e.currentTarget.value = '';
          ingestFiles(files);
        }}
      />
      <input
        ref={subtitleInputRef}
        type="file"
        multiple
        accept=".srt,.vtt,text/vtt"
        className="hidden"
        onChange={handleSubtitleInputChange}
      />
      <input
        ref={relinkInputRef}
        type="file"
        accept="video/*,audio/*,.mkv,.avi,.flac"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const target = relinkTargetItemRef.current;
          e.currentTarget.value = '';
          if (file && target) {
            fileMapRef.current.set(target.id, file);
            loadAndPlayItem(target, file);
          }
        }}
      />

      {/* Left Desktop Navigation Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onOpenMedia={handleOpenMedia}
        onDownloadPlayer={() => setDownloadModalOpen(true)}
        counts={counts}
      />

      {/* Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Mobile Top Bar */}
        <MobileTopBar
          activeSection={activeSection}
          onNavigate={setActiveSection}
          onOpenMedia={handleOpenMedia}
          pageTitle={pageTitle}
        />

        {/* Desktop Contextual Top Bar */}
        <header className="hidden md:flex items-center justify-between gap-8 px-6 lg:px-8 h-16 border-b border-slate-200 dark:border-white/[0.07] bg-white/80 dark:bg-[#06070B]/80 backdrop-blur-xl sticky top-0 z-20">
          <div className="min-w-0">
            <span className="font-display font-semibold text-base text-slate-900 dark:text-white whitespace-nowrap">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label="Toggle color theme"
              title={`Switch to ${settings.theme === 'dark' ? 'Light' : 'Dark'} mode`}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsQueueOpen((v) => !v)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                isQueueOpen
                  ? 'bg-blue-600/15 border-blue-500/35 text-blue-600 dark:text-blue-400'
                  : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <ListMusic className="w-4 h-4" />
              <span>Queue</span>
              {queueItems.length > 0 && (
                <span className="font-mono tabular-nums opacity-80">({queueItems.length})</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenMedia}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs font-semibold transition-all whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Open Media</span>
            </button>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-36 md:pb-24 max-w-7xl w-full mx-auto">
          {/* Active Universal Video / Music Player Stage */}
          {activeItem && (
            <MediaPlayerStage
              item={activeItem}
              objectUrl={activeObjectUrl}
              needsRelink={needsRelink}
              expanded={isPlayerExpanded}
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration}
              volume={volume}
              muted={muted}
              speed={speed}
              shuffle={shuffle}
              repeatMode={repeatMode}
              hasPrev={queueIndex > 0 || repeatMode === 'all'}
              hasNext={queueIndex < queueItems.length - 1 || repeatMode === 'all'}
              settings={settings}
              mediaError={mediaError}
              mediaElementRef={mediaElRef}
              onMinimize={() => setIsPlayerExpanded(false)}
              onClose={() => {
                if (mediaElRef.current) {
                  mediaElRef.current.pause();
                  persistPlaybackPosition(activeItem.id, mediaElRef.current.currentTime || 0);
                }
                if (activeUrlRef.current) {
                  URL.revokeObjectURL(activeUrlRef.current);
                  activeUrlRef.current = null;
                }
                setActiveObjectUrl(null);
                setActiveItemId(null);
                setIsPlaying(false);
              }}
              onTogglePlay={handleTogglePlay}
              onSeek={handleSeek}
              onVolumeChange={handleVolumeChange}
              onToggleMute={() => setMuted((v) => !v)}
              onSpeedChange={setSpeed}
              onPrev={handlePrev}
              onNext={handleNext}
              onToggleShuffle={() => setShuffle((v) => !v)}
              onCycleRepeat={() =>
                setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
              }
              onImportSubtitle={handleImportSubtitleForItem}
              onDownloadMedia={handleDownloadMediaItem}
              onDownloadSubtitle={handleDownloadSubtitleTrack}
              onSelectSubtitleTrack={(itemId, trackId) => {
                setMediaItems((prev) =>
                  prev.map((m) => {
                    if (m.id !== itemId) return m;
                    const updated = { ...m, activeSubtitleId: trackId };
                    saveMediaItem(updated).catch(() => {});
                    return updated;
                  })
                );
              }}
              onUpdateSubtitlePrefs={(patch: Partial<SubtitlePreferences>) =>
                updateSettings({ subtitles: { ...settings.subtitles, ...patch } })
              }
              onAddToPlaylist={(item) => setAddToPlaylistItem(item)}
              onToggleQueue={() => setIsQueueOpen((v) => !v)}
              onOpenShortcuts={() => setShortcutsOpen(true)}
              onRelinkItem={handleRelinkItem}
              onTimeUpdate={(t) => {
                setCurrentTime(t);
                if (activeItem && Math.abs(t - lastSavedPosTimeRef.current) >= 3) {
                  lastSavedPosTimeRef.current = t;
                  persistPlaybackPosition(activeItem.id, t);
                }
              }}
              onDurationDetected={(d) => {
                setDuration(d);
                if (activeItem && (!activeItem.duration || Math.abs(activeItem.duration - d) > 1)) {
                  const updated = { ...activeItem, duration: d };
                  saveMediaItem(updated).catch(() => {});
                  setMediaItems((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
                }
              }}
              onEnded={() => {
                if (settings.autoplayNext || repeatMode !== 'off') {
                  handleNext();
                } else {
                  setIsPlaying(false);
                }
              }}
              onPlayStateChange={setIsPlaying}
              onMediaError={setMediaError}
            />
          )}

          {/* Importing Loading Banner */}
          {isImporting && (
            <div className="mb-6 px-4 py-3 rounded-xl bg-blue-600/10 border border-blue-500/25 text-xs font-medium text-blue-600 dark:text-blue-300 flex items-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
              <span>Indexing local media metadata and generating thumbnails...</span>
            </div>
          )}

          {/* Active Dashboard View */}
          {!isReady ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-56 rounded-3xl bg-slate-200 dark:bg-white/5" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-44 rounded-2xl bg-slate-200 dark:bg-white/5" />
                ))}
              </div>
            </div>
          ) : activeSection === 'home' ? (
            <HomeView
              mediaItems={mediaItems}
              playlists={playlists}
              activeItemId={activeItemId}
              onOpenMedia={handleOpenMedia}
              onDownloadPlayer={() => setDownloadModalOpen(true)}
              onNavigate={setActiveSection}
              onPlayItem={playItem}
              onAddToQueue={(item) => {
                setQueueIds((prev) => [...prev, item.id]);
                pushToast('info', `Added "${item.title}" to queue`);
              }}
              onAddToPlaylist={(item) => setAddToPlaylistItem(item)}
              onImportSubtitle={handleImportSubtitleForItem}
              onDownloadItem={handleDownloadMediaItem}
              onDeleteItem={(item) => {
                setConfirmState({
                  open: true,
                  title: 'Remove Media Item',
                  description: `Remove "${item.title}" from your MY PLAYER library? Your original file on disk will not be deleted.`,
                  confirmLabel: 'Remove',
                  destructive: true,
                  onConfirm: async () => {
                    setConfirmState((s) => ({ ...s, open: false }));
                    if (activeItemId === item.id) {
                      setActiveItemId(null);
                      setActiveObjectUrl(null);
                    }
                    fileMapRef.current.delete(item.id);
                    await deleteMediaItem(item.id);
                    setMediaItems((prev) => prev.filter((m) => m.id !== item.id));
                    setQueueIds((prev) => prev.filter((id) => id !== item.id));
                    pushToast('info', `Removed "${item.title}" from library`);
                  },
                });
              }}
              onPlayPlaylist={(pl) => handlePlayPlaylist(pl, false)}
              onCreatePlaylist={() => setPlaylistModal({ open: true, mode: 'create' })}
            />
          ) : activeSection === 'playlists' ? (
            <PlaylistsView
              playlists={playlists}
              mediaItems={mediaItems}
              onCreatePlaylist={() => setPlaylistModal({ open: true, mode: 'create' })}
              onRenamePlaylist={(pl) =>
                setPlaylistModal({ open: true, mode: 'rename', playlist: pl })
              }
              onDeletePlaylist={(pl) => {
                setConfirmState({
                  open: true,
                  title: 'Delete Playlist',
                  description: `Delete playlist "${pl.name}"? Media items will remain in your library.`,
                  confirmLabel: 'Delete',
                  destructive: true,
                  onConfirm: async () => {
                    setConfirmState((s) => ({ ...s, open: false }));
                    await deletePlaylist(pl.id);
                    setPlaylists((prev) => prev.filter((p) => p.id !== pl.id));
                    pushToast('info', `Deleted playlist "${pl.name}"`);
                  },
                });
              }}
              onPlayPlaylist={handlePlayPlaylist}
              onPlaySingleItem={playItem}
              onUpdatePlaylistItems={async (playlistId, newItemIds) => {
                const target = playlists.find((p) => p.id === playlistId);
                if (!target) return;
                const updated: Playlist = {
                  ...target,
                  itemIds: newItemIds,
                  updatedAt: Date.now(),
                };
                await savePlaylist(updated);
                setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
              }}
              onExportPlaylistJson={handleExportPlaylistJson}
              onExportPlaylistM3u={handleExportPlaylistM3u}
              onImportPlaylistJson={handleImportPlaylistJson}
            />
          ) : activeSection === 'settings' ? (
            <SettingsView
              settings={settings}
              mediaCount={mediaItems.length}
              playlistCount={playlists.length}
              onUpdateSettings={updateSettings}
              onResetSettings={() => {
                setConfirmState({
                  open: true,
                  title: 'Reset Player Settings',
                  description:
                    'Restore theme, playback speed, subtitle styling, and shortcut preferences to factory defaults?',
                  confirmLabel: 'Reset Settings',
                  onConfirm: async () => {
                    setConfirmState((s) => ({ ...s, open: false }));
                    await saveSettings(DEFAULT_SETTINGS);
                    setSettings(DEFAULT_SETTINGS);
                    setSpeed(DEFAULT_SETTINGS.defaultSpeed);
                    setVolume(DEFAULT_SETTINGS.defaultVolume);
                    pushToast('success', 'Settings reset to defaults');
                  },
                });
              }}
              onClearLibrary={() => {
                setConfirmState({
                  open: true,
                  title: 'Clear Local Library & Playlists',
                  description:
                    'This removes all indexed media records, cached thumbnails, playback history, and playlists from MY PLAYER. Your files on disk remain untouched.',
                  confirmLabel: 'Clear Everything',
                  destructive: true,
                  onConfirm: async () => {
                    setConfirmState((s) => ({ ...s, open: false }));
                    await clearAllLibraryData();
                    fileMapRef.current.clear();
                    setMediaItems([]);
                    setPlaylists([]);
                    setQueueIds([]);
                    setActiveItemId(null);
                    setActiveObjectUrl(null);
                    setIsPlaying(false);
                    pushToast('info', 'Local library cleared');
                  },
                });
              }}
              onDownloadPlayer={() => setDownloadModalOpen(true)}
            />
          ) : (
            <MediaLibraryView
              section={activeSection}
              items={mediaItems}
              activeItemId={activeItemId}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onNavigate={setActiveSection}
              onOpenMedia={handleOpenMedia}
              onPlayItem={playItem}
              onAddToQueue={(item) => {
                setQueueIds((prev) => [...prev, item.id]);
                pushToast('info', `Added "${item.title}" to queue`);
              }}
              onAddToPlaylist={(item) => setAddToPlaylistItem(item)}
              onImportSubtitle={handleImportSubtitleForItem}
              onDownloadItem={handleDownloadMediaItem}
              onDeleteItem={(item) => {
                setConfirmState({
                  open: true,
                  title: 'Remove Media Item',
                  description: `Remove "${item.title}" from your MY PLAYER library? Your original file on disk will not be deleted.`,
                  confirmLabel: 'Remove',
                  destructive: true,
                  onConfirm: async () => {
                    setConfirmState((s) => ({ ...s, open: false }));
                    if (activeItemId === item.id) {
                      setActiveItemId(null);
                      setActiveObjectUrl(null);
                    }
                    fileMapRef.current.delete(item.id);
                    await deleteMediaItem(item.id);
                    setMediaItems((prev) => prev.filter((m) => m.id !== item.id));
                    setQueueIds((prev) => prev.filter((id) => id !== item.id));
                    pushToast('info', `Removed "${item.title}" from library`);
                  },
                });
              }}
              onClearHistory={
                activeSection === 'recent'
                  ? async () => {
                      const updated = mediaItems.map((m) => ({
                        ...m,
                        lastPlayedAt: undefined,
                        playbackPosition: 0,
                      }));
                      await Promise.all(updated.map((m) => saveMediaItem(m)));
                      setMediaItems(updated);
                      pushToast('info', 'Playback history cleared');
                    }
                  : undefined
              }
            />
          )}
        </main>
      </div>

      {/* Right-Side Queue Panel */}
      <QueuePanel
        open={isQueueOpen}
        onClose={() => setIsQueueOpen(false)}
        queueItems={queueItems}
        currentItemId={activeItemId}
        shuffle={shuffle}
        repeatMode={repeatMode}
        onToggleShuffle={() => setShuffle((v) => !v)}
        onCycleRepeat={() =>
          setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
        }
        onSelectQueueIndex={(idx) => {
          const item = queueItems[idx];
          if (item) {
            setQueueIndex(idx);
            loadAndPlayItem(item);
          }
        }}
        onMoveItem={(from, to) => {
          setQueueIds((prev) => {
            if (to < 0 || to >= prev.length) return prev;
            const next = [...prev];
            const [moved] = next.splice(from, 1);
            next.splice(to, 0, moved);
            return next;
          });
        }}
        onRemoveItem={(idx) => {
          setQueueIds((prev) => prev.filter((_, i) => i !== idx));
        }}
        onClearQueue={() => {
          setQueueIds([]);
          setQueueIndex(-1);
        }}
        onSaveQueueAsPlaylist={() =>
          setPlaylistModal({ open: true, mode: 'create', seedItemIds: queueIds })
        }
      />

      {/* Persistent Docked Mini-Player when stage is minimized */}
      {activeItem && !isPlayerExpanded && (
        <MiniPlayerBar
          item={activeItem}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          hasPrev={queueIndex > 0 || repeatMode === 'all'}
          hasNext={queueIndex < queueItems.length - 1 || repeatMode === 'all'}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onExpand={() => setIsPlayerExpanded(true)}
          onClose={() => {
            if (mediaElRef.current) mediaElRef.current.pause();
            if (activeUrlRef.current) {
              URL.revokeObjectURL(activeUrlRef.current);
              activeUrlRef.current = null;
            }
            setActiveObjectUrl(null);
            setActiveItemId(null);
            setIsPlaying(false);
          }}
        />
      )}

      {/* Mobile Bottom Navigation */}
      <MobileBottomBar activeSection={activeSection} onNavigate={setActiveSection} />

      {/* Drag & Drop Global Overlay */}
      {isDraggingOver && (
        <div className="fixed inset-0 z-[90] bg-[#06070B]/85 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none">
          <div className="max-w-md w-full rounded-3xl border-2 border-dashed border-blue-500 bg-[#0C1120] p-10 text-center shadow-2xl">
            <UploadCloud className="w-12 h-12 text-blue-400 mx-auto mb-3" />
            <h2 className="font-display font-bold text-xl text-white">
              Drop Media to Import
            </h2>
            <p className="text-sm text-slate-300 mt-2">
              Videos, music tracks, and .SRT / .VTT subtitle files stay strictly local on your device.
            </p>
          </div>
        </div>
      )}

      {/* Modals & Toasts */}
      <PlaylistFormModal
        open={playlistModal.open}
        mode={playlistModal.mode}
        initialName={playlistModal.playlist?.name}
        initialDescription={playlistModal.playlist?.description}
        onSubmit={handleCreateOrRenamePlaylist}
        onClose={() => setPlaylistModal({ open: false, mode: 'create' })}
      />

      <AddToPlaylistModal
        item={addToPlaylistItem}
        playlists={playlists}
        onAddToPlaylist={async (playlistId, itemId) => {
          const pl = playlists.find((p) => p.id === playlistId);
          if (!pl || pl.itemIds.includes(itemId)) return;
          const updated: Playlist = {
            ...pl,
            itemIds: [...pl.itemIds, itemId],
            updatedAt: Date.now(),
          };
          await savePlaylist(updated);
          setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
          pushToast('success', `Added to "${pl.name}"`);
        }}
        onCreateAndAdd={async (name, itemId) => {
          const now = Date.now();
          const pl: Playlist = {
            id: createId('pl'),
            name,
            itemIds: [itemId],
            createdAt: now,
            updatedAt: now,
          };
          await savePlaylist(pl);
          setPlaylists((prev) => [pl, ...prev]);
          pushToast('success', `Created "${name}" and added track`);
        }}
        onClose={() => setAddToPlaylistItem(null)}
      />

      <RelinkModal
        item={relinkPromptItem}
        onRelink={triggerRelinkPicker}
        onClose={() => setRelinkPromptItem(null)}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <DownloadPlayerModal
        open={downloadModalOpen}
        isInstallable={pwaInstall.isInstallable}
        isInstalled={pwaInstall.isInstalled}
        isIOS={pwaInstall.isIOS}
        onInstallPWA={pwaInstall.install}
        onClose={() => setDownloadModalOpen(false)}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        destructive={confirmState.destructive}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
