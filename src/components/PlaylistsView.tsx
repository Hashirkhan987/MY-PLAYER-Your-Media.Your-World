import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Edit3,
  GripVertical,
  ListMusic,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { MediaItem, Playlist } from '../types/media';
import { formatTime } from '../lib/formatters';

interface PlaylistsViewProps {
  playlists: Playlist[];
  mediaItems: MediaItem[];
  onCreatePlaylist: () => void;
  onRenamePlaylist: (playlist: Playlist) => void;
  onDeletePlaylist: (playlist: Playlist) => void;
  onPlayPlaylist: (playlist: Playlist, shuffle?: boolean) => void;
  onPlaySingleItem: (item: MediaItem) => void;
  onUpdatePlaylistItems: (playlistId: string, newItemIds: string[]) => void;
  onExportPlaylistJson: (playlist: Playlist) => void;
  onExportPlaylistM3u: (playlist: Playlist) => void;
  onImportPlaylistJson: (file: File) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  mediaItems,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onPlayPlaylist,
  onPlaySingleItem,
  onUpdatePlaylistItems,
  onExportPlaylistJson,
  onExportPlaylistM3u,
  onImportPlaylistJson,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    playlists.length > 0 ? playlists[0].id : null
  );
  const [showAddTrackPicker, setShowAddTrackPicker] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const mediaMap = useMemo(() => {
    const map = new Map<string, MediaItem>();
    mediaItems.forEach((m) => map.set(m.id, m));
    return map;
  }, [mediaItems]);

  const activePlaylist = useMemo(() => {
    if (playlists.length === 0) return null;
    return playlists.find((p) => p.id === selectedId) || playlists[0];
  }, [playlists, selectedId]);

  const resolvedTracks = useMemo(() => {
    if (!activePlaylist) return [];
    return activePlaylist.itemIds
      .map((id, index) => ({
        id,
        index,
        item: mediaMap.get(id) || null,
        snapshot: activePlaylist.trackSnapshots?.find((s) => s.id === id),
      }));
  }, [activePlaylist, mediaMap]);

  const availableToAdd = useMemo(() => {
    if (!activePlaylist) return [];
    const existing = new Set(activePlaylist.itemIds);
    return mediaItems.filter((m) => !existing.has(m.id));
  }, [activePlaylist, mediaItems]);

  const moveTrack = (fromIdx: number, toIdx: number) => {
    if (!activePlaylist) return;
    if (toIdx < 0 || toIdx >= activePlaylist.itemIds.length || fromIdx === toIdx) return;
    const next = [...activePlaylist.itemIds];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onUpdatePlaylistItems(activePlaylist.id, next);
  };

  const removeTrackAt = (idx: number) => {
    if (!activePlaylist) return;
    const next = activePlaylist.itemIds.filter((_, i) => i !== idx);
    onUpdatePlaylistItems(activePlaylist.id, next);
  };

  const addTrack = (itemId: string) => {
    if (!activePlaylist) return;
    if (activePlaylist.itemIds.includes(itemId)) return;
    onUpdatePlaylistItems(activePlaylist.id, [...activePlaylist.itemIds, itemId]);
  };

  return (
    <div className="space-y-6">
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportPlaylistJson(f);
          e.currentTarget.value = '';
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Playlists
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Create, reorder, import, and export playlists stored locally in IndexedDB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>

          <button
            type="button"
            onClick={onCreatePlaylist}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Playlist
          </button>
        </div>
      </div>

      {playlists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center bg-white/60 dark:bg-white/[0.02]">
          <ListMusic className="w-10 h-10 text-blue-500 mx-auto mb-3 opacity-80" />
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            No playlists created yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Group movies, series episodes, or music albums into custom queues, or import an existing MY PLAYER playlist JSON file.
          </p>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Create Your First Playlist
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start">
          {/* Left Playlist Selector */}
          <div className="rounded-2xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/[0.07] p-2 space-y-1">
            {playlists.map((pl) => {
              const selected = activePlaylist?.id === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(pl.id);
                    setShowAddTrackPicker(false);
                  }}
                  className={`w-full px-3.5 py-3 rounded-xl text-left transition-colors flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-blue-600/12 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{pl.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {pl.itemIds.length} {pl.itemIds.length === 1 ? 'track' : 'tracks'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Playlist Detail & Editor */}
          {activePlaylist && (
            <div className="rounded-2xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/[0.07] p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-white/[0.07]">
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white truncate">
                    {activePlaylist.name}
                  </h2>
                  {activePlaylist.description && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      {activePlaylist.description}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 font-mono tabular-nums">
                    {activePlaylist.itemIds.length} tracks · Updated{' '}
                    {new Date(activePlaylist.updatedAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={activePlaylist.itemIds.length === 0}
                    onClick={() => onPlayPlaylist(activePlaylist, false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    Play All
                  </button>
                  <button
                    type="button"
                    disabled={activePlaylist.itemIds.length < 2}
                    onClick={() => onPlayPlaylist(activePlaylist, true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 disabled:opacity-40 text-xs font-medium text-slate-800 dark:text-white whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Shuffle
                  </button>
                  <button
                    type="button"
                    onClick={() => onRenamePlaylist(activePlaylist)}
                    aria-label="Rename playlist"
                    title="Rename playlist"
                    className="p-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportPlaylistJson(activePlaylist)}
                    title="Export JSON metadata"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportPlaylistM3u(activePlaylist)}
                    title="Export M3U playlist"
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    M3U
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(activePlaylist)}
                    aria-label="Delete playlist"
                    title="Delete playlist"
                    className="p-2 rounded-xl border border-slate-200 dark:border-white/10 text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Add Track Trigger */}
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Drag tracks or use arrows to reorder playback sequence
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddTrackPicker((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/12 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-medium whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddTrackPicker ? 'Done Adding' : 'Add Tracks'}
                </button>
              </div>

              {/* Inline Library Picker */}
              {showAddTrackPicker && (
                <div className="mt-3 p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    Select media from your local library
                  </p>
                  {availableToAdd.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                      {mediaItems.length === 0
                        ? 'Your library is empty. Import media files first.'
                        : 'All library tracks are already in this playlist.'}
                    </p>
                  ) : (
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {availableToAdd.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => addTrack(item.id)}
                          className="w-full px-3 py-2 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 flex items-center justify-between gap-2 text-left transition-colors"
                        >
                          <span className="text-xs font-medium text-slate-900 dark:text-white truncate">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400 shrink-0">
                            + Add
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Playlist Track Rows */}
              <div className="mt-4 space-y-1.5">
                {resolvedTracks.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    This playlist has no tracks yet. Click "Add Tracks" above to add songs or videos.
                  </div>
                ) : (
                  resolvedTracks.map(({ id, index, item, snapshot }) => {
                    const label = item?.title || snapshot?.title || snapshot?.name || 'Missing local track';
                    const subtitle = item
                      ? `${item.kind === 'audio' && item.artist ? `${item.artist} · ` : ''}${item.extension.toUpperCase()} · ${formatTime(item.duration)}`
                      : `Not matched in current library${snapshot?.name ? ` (${snapshot.name})` : ''}`;

                    return (
                      <div
                        key={`${id}_${index}`}
                        draggable
                        onDragStart={() => setDragIdx(index)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragIdx !== null) moveTrack(dragIdx, index);
                          setDragIdx(null);
                        }}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-50/70 dark:bg-white/[0.02] hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors"
                      >
                        <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />

                        <span className="w-5 text-xs font-mono tabular-nums text-slate-400 shrink-0">
                          {index + 1}
                        </span>

                        <button
                          type="button"
                          disabled={!item}
                          onClick={() => item && onPlaySingleItem(item)}
                          className="flex-1 min-w-0 text-left disabled:opacity-60"
                        >
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {label}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                            {subtitle}
                          </p>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveTrack(index, index - 1)}
                            aria-label="Move track up"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === resolvedTracks.length - 1}
                            onClick={() => moveTrack(index, index + 1)}
                            aria-label="Move track down"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-25"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeTrackAt(index)}
                            aria-label="Remove track from playlist"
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
            </div>
          )}
        </div>
      )}
    </div>
  );
};
