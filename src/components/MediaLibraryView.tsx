import React, { useMemo, useState } from 'react';
import {
  FolderOpen,
  LayoutGrid,
  List,
  Search,
  Trash2,
} from 'lucide-react';
import type { MediaItem, NavSection, SortOption } from '../types/media';
import { MediaCard } from './MediaCard';

interface MediaLibraryViewProps {
  section: 'all' | 'videos' | 'music' | 'recent';
  items: MediaItem[];
  activeItemId?: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenMedia: () => void;
  onPlayItem: (item: MediaItem) => void;
  onAddToQueue: (item: MediaItem) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  onImportSubtitle: (itemId: string) => void;
  onDownloadItem: (item: MediaItem) => void;
  onDeleteItem: (item: MediaItem) => void;
  onClearHistory?: () => void;
}

export const MediaLibraryView: React.FC<MediaLibraryViewProps> = ({
  section,
  items,
  activeItemId,
  searchQuery,
  onSearchChange,
  onNavigate,
  onOpenMedia,
  onPlayItem,
  onAddToQueue,
  onAddToPlaylist,
  onImportSubtitle,
  onDownloadItem,
  onDeleteItem,
  onClearHistory,
}) => {
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortOption>(
    section === 'recent' ? 'recentPlayed' : 'recentAdded'
  );
  const [formatFilter, setFormatFilter] = useState<string>('all');

  const baseItems = useMemo(() => {
    if (section === 'videos') return items.filter((m) => m.kind === 'video');
    if (section === 'music') return items.filter((m) => m.kind === 'audio');
    if (section === 'recent') return items.filter((m) => Boolean(m.lastPlayedAt));
    return items;
  }, [items, section]);

  const availableFormats = useMemo(() => {
    const exts = new Set<string>();
    baseItems.forEach((m) => {
      if (m.extension) exts.add(m.extension.toLowerCase());
    });
    return ['all', ...Array.from(exts).sort()];
  }, [baseItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = baseItems.filter((item) => {
      if (formatFilter !== 'all' && item.extension.toLowerCase() !== formatFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        (item.artist && item.artist.toLowerCase().includes(q)) ||
        (item.album && item.album.toLowerCase().includes(q)) ||
        item.extension.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortBy === 'recentPlayed') {
      sorted.sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0));
    } else if (sortBy === 'nameAsc') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === 'durationDesc') {
      sorted.sort((a, b) => b.duration - a.duration);
    } else if (sortBy === 'sizeDesc') {
      sorted.sort((a, b) => b.size - a.size);
    } else {
      sorted.sort((a, b) => b.addedAt - a.addedAt);
    }
    return sorted;
  }, [baseItems, formatFilter, searchQuery, sortBy]);

  const title =
    section === 'videos'
      ? 'Videos'
      : section === 'music'
        ? 'Music'
        : section === 'recent'
          ? 'Recently Played'
          : 'All Media';

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'} stored locally
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Category Filter when inside Library */}
          {section !== 'recent' && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'videos', label: 'Videos' },
                  { id: 'music', label: 'Music' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFormatFilter('all');
                    onNavigate(tab.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    section === tab.id
                      ? 'bg-white dark:bg-[#141B2D] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {section === 'recent' && baseItems.length > 0 && onClearHistory && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear History
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMedia}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs font-semibold whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Add Media
          </button>
        </div>
      </div>

      {/* Search, Format Filter, Sort, Layout Switch */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by title, artist, album, or format..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          {availableFormats.length > 2 && (
            <select
              aria-label="Filter by format"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {availableFormats.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt === 'all' ? 'All formats' : fmt.toUpperCase()}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Sort media"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="recentAdded">Recently Added</option>
            <option value="recentPlayed">Recently Played</option>
            <option value="nameAsc">Name (A–Z)</option>
            <option value="durationDesc">Duration</option>
            <option value="sizeDesc">File Size</option>
          </select>

          <div className="flex items-center p-1 rounded-xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg transition-colors ${
                layout === 'grid'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayout('list')}
              aria-label="List view"
              className={`p-1.5 rounded-lg transition-colors ${
                layout === 'list'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty State or Populated Grid/List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-12 text-center bg-white/60 dark:bg-white/[0.02]">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            {baseItems.length === 0
              ? section === 'recent'
                ? 'No recently played media'
                : `No ${section === 'all' ? 'media files' : section} in your library`
              : 'No matching results'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            {baseItems.length === 0
              ? 'Select files from your device or drag and drop videos, music, and subtitle files anywhere in MY PLAYER.'
              : 'Try clearing your search filter or changing the format selector.'}
          </p>
          {baseItems.length === 0 && (
            <button
              type="button"
              onClick={onOpenMedia}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-medium"
            >
              <FolderOpen className="w-4 h-4" />
              Open Media Files
            </button>
          )}
        </div>
      ) : layout === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                layout="grid"
                isActive={item.id === activeItemId}
                onPlay={onPlayItem}
                onAddToQueue={onAddToQueue}
                onAddToPlaylist={onAddToPlaylist}
                onImportSubtitle={onImportSubtitle}
                onDownload={onDownloadItem}
                onDelete={onDeleteItem}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredItems.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                layout="list"
                isActive={item.id === activeItemId}
                onPlay={onPlayItem}
                onAddToQueue={onAddToQueue}
                onAddToPlaylist={onAddToPlaylist}
                onImportSubtitle={onImportSubtitle}
                onDownload={onDownloadItem}
                onDelete={onDeleteItem}
              />
          ))}
        </div>
      )}
    </div>
  );
};
