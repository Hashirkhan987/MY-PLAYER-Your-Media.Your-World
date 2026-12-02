import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Captions,
  ChevronDown,
  Download,
  FolderOpen,
  Gauge,
  Keyboard,
  ListMusic,
  ListPlus,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  MediaItem,
  PlaybackSpeed,
  PlayerSettings,
  RepeatMode,
  SubtitleColor,
  SubtitlePosition,
  SubtitlePreferences,
  SubtitleSize,
  SubtitleTrack,
} from '../types/media';
import { formatFileSize, formatTime } from '../lib/formatters';
import { findActiveCues } from '../lib/subtitleParser';
import { getPlatformCapabilities } from '../lib/platform';

const DEFAULT_ALBUM_ART = '/src/assets/images/default_album_art_1795374353597.jpg';
const SPEEDS: PlaybackSpeed[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface MediaPlayerStageProps {
  item: MediaItem;
  objectUrl: string | null;
  needsRelink: boolean;
  expanded: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  speed: PlaybackSpeed;
  shuffle: boolean;
  repeatMode: RepeatMode;
  hasPrev: boolean;
  hasNext: boolean;
  settings: PlayerSettings;
  mediaError: string | null;
  mediaElementRef: React.RefObject<HTMLVideoElement | HTMLAudioElement | null>;
  onMinimize: () => void;
  onClose: () => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onImportSubtitle: (itemId: string) => void;
  onDownloadMedia: (item: MediaItem) => void;
  onDownloadSubtitle: (track: SubtitleTrack) => void;
  onSelectSubtitleTrack: (itemId: string, trackId: string | null) => void;
  onUpdateSubtitlePrefs: (patch: Partial<SubtitlePreferences>) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  onToggleQueue: () => void;
  onOpenShortcuts: () => void;
  onRelinkItem: (item: MediaItem) => void;
  onTimeUpdate: (time: number) => void;
  onDurationDetected: (duration: number) => void;
  onEnded: () => void;
  onPlayStateChange: (playing: boolean) => void;
  onMediaError: (message: string | null) => void;
}

export const MediaPlayerStage: React.FC<MediaPlayerStageProps> = ({
  item,
  objectUrl,
  needsRelink,
  expanded,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  speed,
  shuffle,
  repeatMode,
  hasPrev,
  hasNext,
  settings,
  mediaError,
  mediaElementRef,
  onMinimize,
  onClose,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onSpeedChange,
  onPrev,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onImportSubtitle,
  onDownloadMedia,
  onDownloadSubtitle,
  onSelectSubtitleTrack,
  onUpdateSubtitlePrefs,
  onAddToPlaylist,
  onToggleQueue,
  onOpenShortcuts,
  onRelinkItem,
  onTimeUpdate,
  onDurationDetected,
  onEnded,
  onPlayStateChange,
  onMediaError,
}) => {
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const connectedElRef = useRef<HTMLMediaElement | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showSubtitleMenu, setShowSubtitleMenu] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPercent, setHoverPercent] = useState<number>(0);
  const [artFallback, setArtFallback] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const capabilities = useMemo(() => getPlatformCapabilities(), []);

  useEffect(() => {
    setArtFallback(false);
  }, [item.id, item.coverArtUrl]);

  // Keep native media element properties in sync
  useEffect(() => {
    const el = mediaElementRef.current;
    if (!el) return;
    el.volume = volume;
    el.muted = muted;
    el.playbackRate = speed;
  }, [volume, muted, speed, mediaElementRef, item.kind, objectUrl]);

  // Fullscreen state listener
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Auto-hide video controls during playback
  const resetControlsTimer = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    if (isPlaying && item.kind === 'video' && !showSpeedMenu && !showSubtitleMenu) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 2800);
    }
  };

  useEffect(() => {
    resetControlsTimer();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, item.kind, showSpeedMenu, showSubtitleMenu]);

  // Real-time Web Audio API spectrum visualizer for music mode
  useEffect(() => {
    if (item.kind !== 'audio' || !expanded || !objectUrl) return;
    const el = mediaElementRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;

    let rafId = 0;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (isPlaying && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (connectedElRef.current !== el) {
        if (sourceNodeRef.current) {
          try {
            sourceNodeRef.current.disconnect();
          } catch {
            // ignore
          }
        }
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.82;
        const source = ctx.createMediaElementSource(el);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        analyserRef.current = analyser;
        sourceNodeRef.current = source;
        connectedElRef.current = el;
      }

      const analyser = analyserRef.current;
      if (!analyser) return;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      const canvasCtx = canvas.getContext('2d');
      if (!canvasCtx) return;

      const draw = () => {
        rafId = requestAnimationFrame(draw);
        analyser.getByteFrequencyData(dataArray);
        const { width, height } = canvas;
        canvasCtx.clearRect(0, 0, width, height);

        const barCount = Math.min(28, bufferLength);
        const gap = 4;
        const barWidth = (width - gap * (barCount - 1)) / barCount;

        for (let i = 0; i < barCount; i++) {
          const val = isPlaying ? dataArray[i] / 255 : 0.08;
          const barHeight = Math.max(4, val * (height - 6));
          const x = i * (barWidth + gap);
          const y = height - barHeight;

          const grad = canvasCtx.createLinearGradient(0, y, 0, height);
          grad.addColorStop(0, '#38BDF8');
          grad.addColorStop(0.55, '#3B82F6');
          grad.addColorStop(1, '#7C3AED');

          canvasCtx.fillStyle = grad;
          canvasCtx.beginPath();
          canvasCtx.roundRect(x, y, barWidth, barHeight, 3);
          canvasCtx.fill();
        }
      };
      draw();
    } catch {
      // Gracefully skip visualizer if browser blocks MediaElementSource
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [item.kind, expanded, objectUrl, isPlaying, mediaElementRef]);

  const toggleFullscreen = async () => {
    const container = stageContainerRef.current;
    if (!container) return;
    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback for mobile Safari iOS video fullscreen
      const vid = mediaElementRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
      vid?.webkitEnterFullscreen?.();
    }
  };

  const togglePiP = async () => {
    const vid = mediaElementRef.current;
    if (!vid || !(vid instanceof HTMLVideoElement)) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled && vid.readyState >= 1) {
        await vid.requestPictureInPicture();
      }
    } catch {
      // ignore PiP errors if browser blocks
    }
  };

  // Active subtitle track & cues
  const activeTrack = useMemo(() => {
    if (!item.subtitleTracks.length) return undefined;
    if (item.activeSubtitleId) {
      return item.subtitleTracks.find((t) => t.id === item.activeSubtitleId) || item.subtitleTracks[0];
    }
    return item.subtitleTracks[0];
  }, [item.subtitleTracks, item.activeSubtitleId]);

  const activeCues = useMemo(() => {
    if (!settings.subtitles.enabled || !activeTrack) return [];
    return findActiveCues(activeTrack.cues, currentTime, settings.subtitles.delaySeconds);
  }, [settings.subtitles.enabled, settings.subtitles.delaySeconds, activeTrack, currentTime]);

  const subtitleSizeClass: Record<SubtitleSize, string> = {
    small: 'text-xs sm:text-sm',
    medium: 'text-sm sm:text-base md:text-lg',
    large: 'text-base sm:text-xl md:text-2xl',
    xlarge: 'text-lg sm:text-2xl md:text-3xl',
  };

  const subtitleColorClass: Record<SubtitleColor, string> = {
    white: 'text-white',
    yellow: 'text-amber-300',
    cyan: 'text-sky-300',
    green: 'text-emerald-300',
  };

  const subtitleBgClass =
    settings.subtitles.background === 'solid'
      ? 'bg-black/90 px-3 py-1.5 rounded-lg'
      : settings.subtitles.background === 'subtle'
        ? 'bg-black/55 backdrop-blur-sm px-3 py-1 rounded-lg'
        : 'drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]';

  const subtitlePosClass: Record<SubtitlePosition, string> = {
    bottom: 'bottom-16 sm:bottom-20',
    middle: 'top-1/2 -translate-y-1/2',
    top: 'top-16',
  };

  const effectiveDuration = duration || item.duration || 0;
  const progressPercent = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  const handleScrubMouseMove = (e: React.MouseEvent<HTMLInputElement>) => {
    if (effectiveDuration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPercent(pct * 100);
    setHoverTime(pct * effectiveDuration);
  };

  return (
    <section
      aria-label="Media Player Stage"
      className={
        expanded
          ? 'mb-6 rounded-2xl overflow-hidden bg-[#070A12] border border-slate-200 dark:border-white/10 shadow-2xl'
          : 'sr-only pointer-events-none'
      }
    >
      {/* Top Player Header Bar (only when expanded and not fullscreen) */}
      {expanded && (
        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[#0A0F1E] border-b border-white/[0.07]">
          <div className="min-w-0 flex items-center gap-3">
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Dock player to mini bar"
              title="Dock down to mini-player"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm sm:text-base text-white truncate">
                {item.title}
              </h2>
              <p className="text-xs text-slate-400 truncate font-mono tabular-nums">
                {item.kind === 'video' ? 'Video' : item.artist || 'Audio'}
                {' · '}
                {item.extension.toUpperCase()}
                {' · '}
                {formatFileSize(item.size)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onDownloadMedia(item)}
              title="Download media file"
              aria-label="Download media file"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onAddToPlaylist(item)}
              title="Add to playlist"
              aria-label="Add to playlist"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ListPlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleQueue}
              title="Toggle queue"
              aria-label="Toggle queue"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ListMusic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenShortcuts}
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
              className="hidden sm:inline-flex p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Keyboard className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close player"
              aria-label="Close player"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ---------------- VIDEO MODE ---------------- */}
      {item.kind === 'video' ? (
        <div
          ref={stageContainerRef}
          onMouseMove={resetControlsTimer}
          onTouchStart={resetControlsTimer}
          className={`relative w-full bg-black select-none ${
            isFullscreen ? 'h-screen w-screen flex items-center justify-center' : 'aspect-video max-h-[72vh]'
          }`}
        >
          {/* Underlying HTML5 Video Element (always stays mounted while active so PiP works) */}
          {objectUrl && !needsRelink && (
            <video
              ref={mediaElementRef as React.RefObject<HTMLVideoElement>}
              src={objectUrl}
              playsInline
              onClick={onTogglePlay}
              onDoubleClick={toggleFullscreen}
              onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (Number.isFinite(v.duration)) onDurationDetected(v.duration);
                v.volume = volume;
                v.muted = muted;
                v.playbackRate = speed;
                if (
                  settings.rememberPosition &&
                  item.playbackPosition > 2 &&
                  item.playbackPosition < (v.duration || Infinity) - 3
                ) {
                  v.currentTime = item.playbackPosition;
                }
                onMediaError(null);
              }}
              onPlay={() => onPlayStateChange(true)}
              onPause={() => onPlayStateChange(false)}
              onEnded={onEnded}
              onError={() =>
                onMediaError(
                  item.nativeSupportNote ||
                    `This browser cannot decode "${item.name}" (${item.extension.toUpperCase()}). MP4 (H.264/AAC) and WebM play natively in browsers; MKV/AVI/HEVC are supported via MY PLAYER native Capacitor (Android) and Tauri (Windows) runtimes.`
                )
              }
              className="w-full h-full object-contain"
            />
          )}

          {/* Relink Required Overlay */}
          {needsRelink && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#070B14]">
              <FolderOpen className="w-10 h-10 text-blue-400 mb-3" />
              <h3 className="font-display font-semibold text-lg text-white">
                Local File Access Needed
              </h3>
              <p className="text-sm text-slate-400 max-w-md mt-1.5 leading-relaxed">
                Select <span className="text-slate-200 font-medium">{item.name}</span> on your device to resume playback from {formatTime(item.playbackPosition)}.
              </p>
              <button
                type="button"
                onClick={() => onRelinkItem(item)}
                className="mt-5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-medium transition-all"
              >
                Choose Local File
              </button>
            </div>
          )}

          {/* Graceful Unsupported Codec / Corrupted File Overlay */}
          {mediaError && !needsRelink && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#070B14]/95">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-3">
                <AlertTriangle className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="font-display font-semibold text-lg text-white">
                Playback Format Notice
              </h3>
              <p className="text-sm text-slate-300 max-w-lg mt-2 leading-relaxed">
                {mediaError}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {hasNext && (
                  <button
                    type="button"
                    onClick={onNext}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-medium transition-colors"
                  >
                    Play Next Item
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRelinkItem(item)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
                >
                  Select Another File
                </button>
              </div>
            </div>
          )}

          {/* Safe Plain-Text Subtitle Overlay (Zero raw HTML injection) */}
          {activeCues.length > 0 && !mediaError && !needsRelink && (
            <div
              className={`pointer-events-none absolute left-4 right-4 flex flex-col items-center text-center z-10 ${subtitlePosClass[settings.subtitles.position]}`}
            >
              <div
                className={`max-w-3xl whitespace-pre-line font-medium leading-snug ${subtitleSizeClass[settings.subtitles.size]} ${subtitleColorClass[settings.subtitles.color]} ${subtitleBgClass}`}
              >
                {activeCues.map((c) => c.text).join('\n')}
              </div>
            </div>
          )}

          {/* Custom Video Controls Overlay */}
          {!needsRelink && !mediaError && (
            <div
              className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/70 to-transparent pt-12 pb-3 px-3 sm:px-5 transition-opacity duration-200 ${
                controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Interactive Seek Bar */}
              <div className="relative flex items-center group mb-2">
                {hoverTime !== null && (
                  <div
                    className="hidden sm:block absolute -top-8 -translate-x-1/2 px-2 py-0.5 rounded bg-black/90 border border-white/15 text-[11px] font-mono tabular-nums text-white pointer-events-none"
                    style={{ left: `${hoverPercent}%` }}
                  >
                    {formatTime(hoverTime)}
                  </div>
                )}
                <input
                  type="range"
                  aria-label="Seek video"
                  min={0}
                  max={effectiveDuration || 100}
                  step={0.1}
                  value={Math.min(currentTime, effectiveDuration || 100)}
                  onMouseMove={handleScrubMouseMove}
                  onMouseLeave={() => setHoverTime(null)}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="media-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #3B82F6 0%, #8B5CF6 ${progressPercent}%, rgba(255,255,255,0.22) ${progressPercent}%, rgba(255,255,255,0.22) 100%)`,
                    height: '5px',
                    borderRadius: '9999px',
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                {/* Left Transport Controls */}
                <div className="flex items-center gap-1 sm:gap-2">
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  >
                    {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => onSeek(Math.max(0, currentTime - 10))}
                    aria-label="Rewind 10 seconds"
                    title="Rewind 10s (J / Left)"
                    className="min-h-[40px] min-w-[36px] rounded-xl text-slate-200 hover:bg-white/10 flex items-center justify-center"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSeek(Math.min(effectiveDuration, currentTime + 10))}
                    aria-label="Forward 10 seconds"
                    title="Forward 10s (L / Right)"
                    className="min-h-[40px] min-w-[36px] rounded-xl text-slate-200 hover:bg-white/10 flex items-center justify-center"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>

                  {/* Volume */}
                  <div className="hidden sm:flex items-center gap-1.5 ml-1">
                    <button
                      type="button"
                      onClick={onToggleMute}
                      aria-label={muted ? 'Unmute' : 'Mute'}
                      className="p-2 rounded-xl text-slate-200 hover:bg-white/10"
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      aria-label="Volume"
                      min={0}
                      max={1}
                      step={0.02}
                      value={muted ? 0 : volume}
                      onChange={(e) => onVolumeChange(Number(e.target.value))}
                      className="media-slider w-20"
                      style={{
                        background: `linear-gradient(to right, #38BDF8 ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.22) ${(muted ? 0 : volume) * 100}%)`,
                        height: '4px',
                        borderRadius: '9999px',
                      }}
                    />
                  </div>

                  {/* Timestamp */}
                  <span className="ml-1.5 text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap">
                    {formatTime(currentTime)} <span className="text-slate-500">/</span>{' '}
                    {formatTime(effectiveDuration)}
                  </span>
                </div>

                {/* Right Controls: Subtitles, Speed, PiP, Fullscreen */}
                <div className="flex items-center gap-1 relative">
                  {/* Subtitle Menu Trigger */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSubtitleMenu((v) => !v);
                        setShowSpeedMenu(false);
                      }}
                      aria-label="Subtitle options"
                      title="Subtitles (C)"
                      className={`min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors ${
                        settings.subtitles.enabled && item.subtitleTracks.length > 0
                          ? 'bg-blue-600/30 text-sky-300 border border-blue-400/30'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Captions className="w-4 h-4" />
                      <span className="hidden sm:inline">CC</span>
                    </button>

                    {showSubtitleMenu && (
                      <div className="absolute bottom-12 right-0 w-72 rounded-2xl bg-[#0D1323]/95 backdrop-blur-xl border border-white/15 p-4 shadow-2xl text-left z-30">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-semibold text-white">
                            Subtitles (.SRT / .VTT)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSubtitlePrefs({ enabled: !settings.subtitles.enabled })
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                              settings.subtitles.enabled
                                ? 'bg-blue-600 text-white'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {settings.subtitles.enabled ? 'On' : 'Off'}
                          </button>
                        </div>

                        {/* Track List */}
                        <div className="space-y-1 max-h-28 overflow-y-auto mb-3">
                          {item.subtitleTracks.length === 0 ? (
                            <p className="text-xs text-slate-400 py-1">
                              No subtitle tracks loaded for this video.
                            </p>
                          ) : (
                            item.subtitleTracks.map((track) => {
                              const isSelected = activeTrack?.id === track.id;
                              return (
                                <div key={track.id} className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectSubtitleTrack(item.id, track.id);
                                      onUpdateSubtitlePrefs({ enabled: true });
                                    }}
                                    className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between ${
                                      isSelected
                                        ? 'bg-blue-600/25 text-sky-300 border border-blue-500/40'
                                        : 'text-slate-300 hover:bg-white/10'
                                    }`}
                                  >
                                    <span className="truncate">{track.label}</span>
                                    <span className="font-mono uppercase text-[10px] text-slate-400 ml-2">
                                      {track.format}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDownloadSubtitle(track)}
                                    title={`Download ${track.label}.${track.format}`}
                                    aria-label={`Download ${track.label} subtitle`}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onImportSubtitle(item.id)}
                          className="w-full mb-3 py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Import .SRT or .VTT File
                        </button>

                        {/* Appearance & Sync Controls */}
                        <div className="pt-3 border-t border-white/10 space-y-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Size</span>
                            <div className="flex items-center gap-1">
                              {(['small', 'medium', 'large'] as SubtitleSize[]).map((sz) => (
                                <button
                                  key={sz}
                                  type="button"
                                  onClick={() => onUpdateSubtitlePrefs({ size: sz })}
                                  className={`px-2 py-0.5 rounded capitalize ${
                                    settings.subtitles.size === sz
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                                  }`}
                                >
                                  {sz === 'small' ? 'S' : sz === 'medium' ? 'M' : 'L'}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Color</span>
                            <div className="flex items-center gap-1.5">
                              {(['white', 'yellow', 'cyan', 'green'] as SubtitleColor[]).map(
                                (clr) => (
                                  <button
                                    key={clr}
                                    type="button"
                                    aria-label={`Subtitle color ${clr}`}
                                    onClick={() => onUpdateSubtitlePrefs({ color: clr })}
                                    className={`w-5 h-5 rounded-full border ${
                                      settings.subtitles.color === clr
                                        ? 'border-blue-400 ring-2 ring-blue-400/40'
                                        : 'border-white/25'
                                    } ${
                                      clr === 'white'
                                        ? 'bg-white'
                                        : clr === 'yellow'
                                          ? 'bg-amber-300'
                                          : clr === 'cyan'
                                            ? 'bg-sky-300'
                                            : 'bg-emerald-300'
                                    }`}
                                  />
                                )
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Position</span>
                            <div className="flex items-center gap-1">
                              {(['bottom', 'middle', 'top'] as SubtitlePosition[]).map((pos) => (
                                <button
                                  key={pos}
                                  type="button"
                                  onClick={() => onUpdateSubtitlePrefs({ position: pos })}
                                  className={`px-2 py-0.5 rounded capitalize ${
                                    settings.subtitles.position === pos
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                                  }`}
                                >
                                  {pos}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-slate-400">Sync Delay</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSubtitlePrefs({
                                    delaySeconds: Number(
                                      Math.max(-15, settings.subtitles.delaySeconds - 0.5).toFixed(1)
                                    ),
                                  })
                                }
                                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-mono"
                              >
                                -0.5s
                              </button>
                              <span className="font-mono tabular-nums text-white w-12 text-center">
                                {settings.subtitles.delaySeconds > 0 ? '+' : ''}
                                {settings.subtitles.delaySeconds.toFixed(1)}s
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSubtitlePrefs({
                                    delaySeconds: Number(
                                      Math.min(15, settings.subtitles.delaySeconds + 0.5).toFixed(1)
                                    ),
                                  })
                                }
                                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-mono"
                              >
                                +0.5s
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Speed Selector */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSpeedMenu((v) => !v);
                        setShowSubtitleMenu(false);
                      }}
                      aria-label="Playback speed"
                      className="min-h-[40px] px-2.5 rounded-xl text-xs font-mono tabular-nums text-slate-200 hover:bg-white/10 flex items-center gap-1"
                    >
                      <Gauge className="w-3.5 h-3.5 hidden sm:inline" />
                      <span>{speed}x</span>
                    </button>

                    {showSpeedMenu && (
                      <div className="absolute bottom-12 right-0 w-28 rounded-xl bg-[#0D1323]/95 backdrop-blur-xl border border-white/15 p-1.5 shadow-2xl z-30">
                        {SPEEDS.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              onSpeedChange(s);
                              setShowSpeedMenu(false);
                            }}
                            className={`w-full px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums text-left flex items-center justify-between ${
                              speed === s
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            <span>{s}x</span>
                            {s === 1 && <span className="text-[10px] opacity-70">Normal</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Picture in Picture */}
                  {capabilities.hasPiP && (
                    <button
                      type="button"
                      onClick={togglePiP}
                      aria-label="Picture in Picture"
                      title="Picture-in-Picture (P)"
                      className="min-h-[40px] min-w-[36px] rounded-xl text-slate-200 hover:bg-white/10 flex items-center justify-center"
                    >
                      <PictureInPicture2 className="w-4 h-4" />
                    </button>
                  )}

                  {/* Fullscreen */}
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    title="Fullscreen (F)"
                    className="min-h-[40px] min-w-[36px] rounded-xl text-slate-200 hover:bg-white/10 flex items-center justify-center"
                  >
                    {isFullscreen ? (
                      <Minimize className="w-4 h-4" />
                    ) : (
                      <Maximize className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ---------------- STUDIO MUSIC PLAYER MODE ---------------- */
        <div className="relative p-5 sm:p-8 bg-gradient-to-br from-[#090D1A] via-[#0D1225] to-[#130D24]">
          {/* Underlying HTML5 Audio Element (always stays mounted while active for background playback) */}
          {objectUrl && !needsRelink && (
            <audio
              ref={mediaElementRef as React.RefObject<HTMLAudioElement>}
              src={objectUrl}
              onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                const a = e.currentTarget;
                if (Number.isFinite(a.duration)) onDurationDetected(a.duration);
                a.volume = volume;
                a.muted = muted;
                a.playbackRate = speed;
                if (
                  settings.rememberPosition &&
                  item.playbackPosition > 2 &&
                  item.playbackPosition < (a.duration || Infinity) - 3
                ) {
                  a.currentTime = item.playbackPosition;
                }
                onMediaError(null);
              }}
              onPlay={() => onPlayStateChange(true)}
              onPause={() => onPlayStateChange(false)}
              onEnded={onEnded}
              onError={() =>
                onMediaError(
                  item.nativeSupportNote ||
                    `Unable to decode "${item.name}". Your browser may not support ${item.extension.toUpperCase()} audio.`
                )
              }
            />
          )}

          {expanded && (
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 sm:gap-8 items-center">
              {/* Album Artwork / Studio Disc Visual */}
              <div className="relative w-44 h-44 sm:w-56 sm:h-56 mx-auto rounded-2xl overflow-hidden bg-[#0E1528] border border-white/10 shadow-2xl shrink-0">
                {!artFallback ? (
                  <img
                    src={item.coverArtUrl || DEFAULT_ALBUM_ART}
                    alt={item.album || item.title}
                    referrerPolicy="no-referrer"
                    onError={() => setArtFallback(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-blue-600/30 via-slate-900 to-violet-700/30 flex items-center justify-center">
                    <SlidersHorizontal className="w-12 h-12 text-blue-300/60" />
                  </div>
                )}
              </div>

              {/* Track Info, Visualizer & Controls */}
              <div className="min-w-0 flex flex-col">
                <div className="text-center md:text-left">
                  <p className="text-xs font-medium text-sky-400 tracking-wide">
                    {item.album || 'Local Audio Library'}
                    {' · '}
                    <span className="font-mono uppercase">{item.extension}</span>
                  </p>
                  <h3 className="mt-1 font-display font-bold text-xl sm:text-2xl text-white truncate">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-400 truncate">
                    {item.artist || item.name}
                  </p>
                </div>

                {needsRelink ? (
                  <div className="mt-5 p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <p className="text-xs text-slate-300">
                      Select <span className="font-medium text-white">{item.name}</span> to resume audio playback.
                    </p>
                    <button
                      type="button"
                      onClick={() => onRelinkItem(item)}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap"
                    >
                      Locate File
                    </button>
                  </div>
                ) : mediaError ? (
                  <div className="mt-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
                    {mediaError}
                  </div>
                ) : (
                  <>
                    {/* Live Web Audio Frequency Visualizer */}
                    <div className="mt-5 h-12 w-full flex items-end">
                      <canvas
                        ref={canvasRef}
                        width={420}
                        height={48}
                        className="w-full h-12 opacity-90"
                        aria-hidden="true"
                      />
                    </div>

                    {/* Seek Slider */}
                    <div className="mt-3">
                      <input
                        type="range"
                        aria-label="Seek audio"
                        min={0}
                        max={effectiveDuration || 100}
                        step={0.1}
                        value={Math.min(currentTime, effectiveDuration || 100)}
                        onChange={(e) => onSeek(Number(e.target.value))}
                        className="media-slider w-full"
                        style={{
                          background: `linear-gradient(to right, #38BDF8 0%, #8B5CF6 ${progressPercent}%, rgba(255,255,255,0.18) ${progressPercent}%, rgba(255,255,255,0.18) 100%)`,
                          height: '5px',
                          borderRadius: '9999px',
                        }}
                      />
                      <div className="mt-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(effectiveDuration)}</span>
                      </div>
                    </div>

                    {/* Transport & Volume Row */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-1.5 sm:gap-2 mx-auto md:mx-0">
                        <button
                          type="button"
                          onClick={onToggleShuffle}
                          aria-label="Shuffle"
                          title="Shuffle"
                          className={`min-h-[44px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                            shuffle
                              ? 'text-sky-400 bg-sky-500/15'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Shuffle className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          disabled={!hasPrev}
                          onClick={onPrev}
                          aria-label="Previous track"
                          className="min-h-[44px] min-w-[40px] rounded-xl text-slate-200 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                        >
                          <SkipBack className="w-5 h-5" />
                        </button>

                        <button
                          type="button"
                          onClick={onTogglePlay}
                          aria-label={isPlaying ? 'Pause' : 'Play'}
                          className="w-12 h-12 rounded-2xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 transition-transform active:scale-95"
                        >
                          {isPlaying ? (
                            <Pause className="w-5 h-5" />
                          ) : (
                            <Play className="w-5 h-5 ml-0.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={!hasNext}
                          onClick={onNext}
                          aria-label="Next track"
                          className="min-h-[44px] min-w-[40px] rounded-xl text-slate-200 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center"
                        >
                          <SkipForward className="w-5 h-5" />
                        </button>

                        <button
                          type="button"
                          onClick={onCycleRepeat}
                          aria-label={`Repeat mode: ${repeatMode}`}
                          title={`Repeat: ${repeatMode}`}
                          className={`min-h-[44px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors ${
                            repeatMode !== 'off'
                              ? 'text-sky-400 bg-sky-500/15'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          {repeatMode === 'one' ? (
                            <Repeat1 className="w-4 h-4" />
                          ) : (
                            <Repeat className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 mx-auto md:mx-0">
                        <button
                          type="button"
                          onClick={onToggleMute}
                          aria-label={muted ? 'Unmute' : 'Mute'}
                          className="p-2 rounded-xl text-slate-300 hover:bg-white/10"
                        >
                          {muted || volume === 0 ? (
                            <VolumeX className="w-4 h-4 text-rose-400" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          aria-label="Audio volume"
                          min={0}
                          max={1}
                          step={0.02}
                          value={muted ? 0 : volume}
                          onChange={(e) => onVolumeChange(Number(e.target.value))}
                          className="media-slider w-24"
                          style={{
                            background: `linear-gradient(to right, #38BDF8 ${(muted ? 0 : volume) * 100}%, rgba(255,255,255,0.2) ${(muted ? 0 : volume) * 100}%)`,
                            height: '4px',
                            borderRadius: '9999px',
                          }}
                        />
                        <select
                          aria-label="Playback speed"
                          value={speed}
                          onChange={(e) => onSpeedChange(Number(e.target.value) as PlaybackSpeed)}
                          className="ml-1 px-2 py-1 rounded-lg bg-white/10 border border-white/10 text-xs font-mono tabular-nums text-slate-200 focus:outline-none"
                        >
                          {SPEEDS.map((s) => (
                            <option key={s} value={s} className="bg-[#0D1323] text-white">
                              {s}x
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
