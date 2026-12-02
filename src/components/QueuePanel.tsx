import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ListPlus,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { MediaItem, RepeatMode } from '../types/media';
import { formatTime } from '../lib/formatters';

interface QueuePanelProps {
  open: boolean;
  onClose: () => void;
  queueItems: MediaItem[];
  currentItemId?: string | null;
  shuffle: boolean;
  repeatMode: RepeatMode;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSelectQueueIndex: (index: number) => void;
  onMoveItem: (fromIndex: number, toIndex: number) => void;
  onRemoveItem: (index: number) => void;
  onClearQueue: () => void;
  onSaveQueueAsPlaylist: () => void;
}

export const QueuePanel: React.FC<QueuePanelProps> = ({
  open,
  onClose,
  queueItems,
  currentItemId,
  shuffle,
  repeatMode,
  onToggleShuffle,
  onCycleRepeat,
  onSelectQueueIndex,
  onMoveItem,
  onRemoveItem,
  onClearQueue,
  onSaveQueueAsPlaylist,
}) => {
  if (!open) return null;

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label="Playback Queue"
        className="fixed lg:sticky top-auto lg:top-0 bottom-0 right-0 z-50 lg:z-20 w-full lg:w-80 max-h-[78vh] lg:max-h-screen lg:h-screen flex flex-col rounded-t-3xl lg:rounded-none bg-white dark:bg-[#090C15] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] shadow-2xl lg:shadow-none"
      >
        {/* Drag handle on mobile */}
        <div className="lg:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 mb-1 shrink-0" />

        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Up Next Queue
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {queueItems.length} {queueItems.length === 1 ? 'item' : 'items'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleShuffle}
              title={shuffle ? 'Shuffle on' : 'Shuffle off'}
              aria-label="Toggle shuffle"
              className={`p-2 rounded-lg transition-colors ${
                shuffle
                  ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              title={`Repeat: ${repeatMode}`}
              aria-label="Cycle repeat mode"
              className={`p-2 rounded-lg transition-colors ${
                repeatMode !== 'off'
                  ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close queue panel"
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {queueItems.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Your queue is empty
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Play any video, song, or playlist to build an active playback queue.
              </p>
            </div>
          ) : (
            queueItems.map((item, idx) => {
              const isCurrent = item.id === currentItemId;
              return (
                <div
                  key={`${item.id}_${idx}`}
                  className={`group flex items-center gap-2.5 p-2 rounded-xl transition-colors ${
                    isCurrent
                      ? 'bg-blue-600/12 dark:bg-blue-500/15 border border-blue-500/25'
                      : 'hover:bg-slate-100 dark:hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectQueueIndex(idx)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 flex items-center justify-center relative">
                      {item.thumbnailUrl || item.coverArtUrl ? (
                        <img
                          src={item.thumbnailUrl || item.coverArtUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Play className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium truncate ${
                          isCurrent
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                        {item.kind === 'audio' && item.artist ? `${item.artist} · ` : ''}
                        {item.duration > 0 ? formatTime(item.duration) : item.extension.toUpperCase()}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveItem(idx, idx - 1)}
                      aria-label="Move up"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === queueItems.length - 1}
                      onClick={() => onMoveItem(idx, idx + 1)}
                      aria-label="Move down"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(idx)}
                      aria-label="Remove from queue"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {queueItems.length > 0 && (
          <div className="p-3 border-t border-slate-200 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={onSaveQueueAsPlaylist}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              <ListPlus className="w-3.5 h-3.5" />
              Save as Playlist
            </button>
            <button
              type="button"
              onClick={onClearQueue}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
        )}
      </aside>
    </>
  );
};
