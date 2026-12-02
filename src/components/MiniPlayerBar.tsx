import React from 'react';
import {
  Film,
  Maximize2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import type { MediaItem } from '../types/media';
import { formatTime } from '../lib/formatters';

interface MiniPlayerBarProps {
  item: MediaItem;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  hasPrev: boolean;
  hasNext: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onExpand: () => void;
  onClose: () => void;
}

export const MiniPlayerBar: React.FC<MiniPlayerBarProps> = ({
  item,
  isPlaying,
  currentTime,
  duration,
  hasPrev,
  hasNext,
  onTogglePlay,
  onPrev,
  onNext,
  onExpand,
  onClose,
}) => {
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="fixed bottom-16 md:bottom-4 left-3 right-3 md:left-64 md:right-6 z-30 rounded-2xl bg-white/95 dark:bg-[#0D1323]/95 backdrop-blur-xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
      {/* Top hairline progress */}
      <div className="h-0.5 w-full bg-slate-200 dark:bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-blue-500 to-violet-500 transition-[width] duration-200"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExpand}
          className="flex items-center gap-3 min-w-0 flex-1 text-left"
        >
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 flex items-center justify-center">
            {item.thumbnailUrl || item.coverArtUrl ? (
              <img
                src={item.thumbnailUrl || item.coverArtUrl}
                alt={item.title}
                className="w-full h-full object-cover"
              />
            ) : item.kind === 'video' ? (
              <Film className="w-4 h-4 text-blue-500" />
            ) : (
              <Music className="w-4 h-4 text-violet-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {item.title}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
              {item.artist ? `${item.artist} · ` : ''}
              {formatTime(currentTime)} / {formatTime(duration || item.duration)}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={onPrev}
            aria-label="Previous track"
            className="hidden sm:inline-flex p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={onNext}
            aria-label="Next track"
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-30"
          >
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onExpand}
            aria-label="Expand player"
            className="hidden sm:inline-flex p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Stop and close player"
            className="p-2 rounded-xl text-slate-400 hover:text-rose-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
