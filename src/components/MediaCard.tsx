import React, { useState } from 'react';
import {
  Captions,
  Download,
  Film,
  ListMusic,
  ListPlus,
  Music,
  Play,
  Trash2,
} from 'lucide-react';
import type { MediaItem } from '../types/media';
import { formatFileSize, formatTime } from '../lib/formatters';

interface MediaCardProps {
  item: MediaItem;
  isActive?: boolean;
  layout?: 'grid' | 'list';
  onPlay: (item: MediaItem) => void;
  onAddToQueue: (item: MediaItem) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  onImportSubtitle?: (itemId: string) => void;
  onDownload?: (item: MediaItem) => void;
  onDelete: (item: MediaItem) => void;
}

export const MediaCard: React.FC<MediaCardProps> = ({
  item,
  isActive = false,
  layout = 'grid',
  onPlay,
  onAddToQueue,
  onAddToPlaylist,
  onImportSubtitle,
  onDownload,
  onDelete,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const thumb = !imgFailed ? item.thumbnailUrl || item.coverArtUrl : undefined;
  const resumePct =
    item.duration > 0 && item.playbackPosition > 2
      ? Math.min(100, Math.round((item.playbackPosition / item.duration) * 100))
      : 0;

  if (layout === 'list') {
    return (
      <div
        className={`group flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-colors ${
          isActive
            ? 'bg-blue-600/10 dark:bg-blue-500/12 border-blue-500/35'
            : 'bg-white dark:bg-[#0B0F1C] border-slate-200 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/15'
        }`}
      >
        <button
          type="button"
          onClick={() => onPlay(item)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left"
        >
          <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-slate-200 dark:bg-[#12192D] shrink-0 flex items-center justify-center">
            {thumb ? (
              <img
                src={thumb}
                alt={item.title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : item.kind === 'video' ? (
              <Film className="w-4 h-4 text-blue-500" />
            ) : (
              <Music className="w-4 h-4 text-violet-500" />
            )}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Play className="w-4 h-4 text-white fill-white" />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-medium truncate ${
                isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'
              }`}
            >
              {item.title}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono tabular-nums">
              {item.kind === 'audio' && item.artist ? `${item.artist} · ` : ''}
              {item.extension.toUpperCase()}
              {' · '}
              {item.duration > 0 ? formatTime(item.duration) : '—'}
              {' · '}
              {formatFileSize(item.size)}
              {item.subtitleTracks.length > 0 ? ` · ${item.subtitleTracks.length} CC` : ''}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {item.kind === 'video' && onImportSubtitle && (
            <button
              type="button"
              onClick={() => onImportSubtitle(item.id)}
              title="Attach .SRT or .VTT subtitle"
              aria-label="Attach subtitle"
              className="p-2 rounded-lg text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <Captions className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onAddToQueue(item)}
            title="Add to queue"
            aria-label="Add to queue"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <ListMusic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onAddToPlaylist(item)}
            title="Add to playlist"
            aria-label="Add to playlist"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <ListPlus className="w-4 h-4" />
          </button>
          {onDownload && (
            <button
              type="button"
              onClick={() => onDownload(item)}
              title="Download media copy"
              aria-label="Download media copy"
              className="p-2 rounded-lg text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(item)}
            title="Remove from library"
            aria-label="Remove from library"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <article
      className={`group rounded-2xl overflow-hidden border transition-all ${
        isActive
          ? 'bg-blue-600/10 dark:bg-blue-500/12 border-blue-500/40'
          : 'bg-white dark:bg-[#0B0F1C] border-slate-200 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/20'
      }`}
    >
      <button
        type="button"
        onClick={() => onPlay(item)}
        className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <div className="relative aspect-video w-full bg-slate-200 dark:bg-[#11182B] overflow-hidden flex items-center justify-center">
          {thumb ? (
            <img
              src={thumb}
              alt={item.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-200 via-slate-100 to-slate-200 dark:from-[#0E152B] dark:via-[#12162A] dark:to-[#18102C] flex items-center justify-center">
              {item.kind === 'video' ? (
                <Film className="w-8 h-8 text-blue-500/80" />
              ) : (
                <Music className="w-8 h-8 text-violet-500/80" />
              )}
            </div>
          )}

          {/* Scrim + Center Play Affordance */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent opacity-60 group-hover:opacity-90 transition-opacity" />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <span className="w-11 h-11 rounded-full bg-gradient-to-r from-blue-600 to-violet-600 text-white flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 ml-0.5 fill-white" />
            </span>
          </div>

          {/* Duration text bottom-right */}
          {item.duration > 0 && (
            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-[11px] font-mono tabular-nums text-white">
              {formatTime(item.duration)}
            </span>
          )}

          {/* Resume Progress Hairline */}
          {resumePct > 0 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-violet-500"
                style={{ width: `${resumePct}%` }}
              />
            </div>
          )}
        </div>
      </button>

      <div className="p-3.5">
        <button
          type="button"
          onClick={() => onPlay(item)}
          className="block w-full text-left"
        >
          <h3
            className={`text-sm font-semibold truncate ${
              isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'
            }`}
          >
            {item.title}
          </h3>
        </button>

        {/* Clean Unboxed Metadata per Zero-Pill Discipline */}
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
          {item.kind === 'audio' && item.artist ? `${item.artist} · ` : ''}
          {item.extension.toUpperCase()}
          {' · '}
          {formatFileSize(item.size)}
          {item.subtitleTracks.length > 0 ? ` · ${item.subtitleTracks.length} Sub` : ''}
        </p>

        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onAddToQueue(item)}
              title="Add to queue"
              aria-label="Add to queue"
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <ListMusic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onAddToPlaylist(item)}
              title="Add to playlist"
              aria-label="Add to playlist"
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <ListPlus className="w-4 h-4" />
            </button>
            {item.kind === 'video' && onImportSubtitle && (
              <button
                type="button"
                onClick={() => onImportSubtitle(item.id)}
                title="Import subtitle (.srt / .vtt)"
                aria-label="Import subtitle"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              >
                <Captions className="w-4 h-4" />
              </button>
            )}
            {onDownload && (
              <button
                type="button"
                onClick={() => onDownload(item)}
                title="Download media copy"
                aria-label="Download media copy"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onDelete(item)}
            title="Remove from library"
            aria-label="Remove from library"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
