import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  Film,
  FolderOpen,
  ListMusic,
  Music,
  Play,
  Plus,
} from 'lucide-react';
import type { MediaItem, NavSection, Playlist } from '../types/media';
import { BrandLogo } from './BrandLogo';
import { MediaCard } from './MediaCard';

const HERO_BACKDROP = '/src/assets/images/hero_cinema_stage_1795374352725.jpg';

interface HomeViewProps {
  mediaItems: MediaItem[];
  playlists: Playlist[];
  activeItemId?: string | null;
  onOpenMedia: () => void;
  onDownloadPlayer: () => void;
  onNavigate: (section: NavSection) => void;
  onPlayItem: (item: MediaItem) => void;
  onAddToQueue: (item: MediaItem) => void;
  onAddToPlaylist: (item: MediaItem) => void;
  onImportSubtitle: (itemId: string) => void;
  onDownloadItem: (item: MediaItem) => void;
  onDeleteItem: (item: MediaItem) => void;
  onPlayPlaylist: (playlist: Playlist) => void;
  onCreatePlaylist: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  mediaItems,
  playlists,
  activeItemId,
  onOpenMedia,
  onDownloadPlayer,
  onNavigate,
  onPlayItem,
  onAddToQueue,
  onAddToPlaylist,
  onImportSubtitle,
  onDownloadItem,
  onDeleteItem,
  onPlayPlaylist,
  onCreatePlaylist,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const recentItems = mediaItems
    .filter((m) => Boolean(m.lastPlayedAt))
    .sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0))
    .slice(0, 4);

  const videoItems = mediaItems.filter((m) => m.kind === 'video').slice(0, 4);
  const musicItems = mediaItems.filter((m) => m.kind === 'audio').slice(0, 4);

  return (
    <div className="space-y-10">
      {/* Welcome Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#080C18]">
        {!heroImgFailed ? (
          <img
            src={HERO_BACKDROP}
            alt="MY PLAYER cinema studio stage"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-65"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B1124] via-[#10132C] to-[#1A1033]" />
        )}
        {/* Measured scrim guaranteeing >= 4.5:1 text contrast */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#06070B]/95 via-[#080D1B]/85 to-[#080D1B]/50" />

        <div className="relative z-10 px-6 py-8 sm:px-10 sm:py-12 max-w-3xl">
          <BrandLogo size={42} />

          <h1
            className="mt-5 font-display font-bold text-3xl sm:text-5xl text-white tracking-tight leading-[1.1]"
            style={{ textWrap: 'balance' }}
          >
            Your Media. Your World.
          </h1>

          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
            Private, local-first playback for cinema, music, and synchronized subtitles. Zero cloud uploads, instant library indexing, and unified playlists across devices.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenMedia}
              className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Open Media</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('playlists')}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <ListMusic className="w-4 h-4" />
              <span>Manage Playlists</span>
            </button>

            <button
              type="button"
              onClick={onDownloadPlayer}
              className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Download Player</span>
            </button>
          </div>
        </div>
      </section>

      {/* Recently Played */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-blue-500" />
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Recently Played
            </h2>
          </div>
          {recentItems.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('recent')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center bg-white/50 dark:bg-white/[0.02]">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No playback history yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Open a local video or audio track to see your resume history here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentItems.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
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
      </section>

      {/* Video Library Preview */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-sky-500" />
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Video Library
            </h2>
          </div>
          {videoItems.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('videos')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              <span>All videos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {videoItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] p-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-[#0B0F1C]">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Your Video Library is empty
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Import MP4, WebM, MOV, or drag and drop video files with optional .SRT / .VTT subtitles.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenMedia}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white/10 hover:bg-slate-800 dark:hover:bg-white/15 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Import Videos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {videoItems.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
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
      </section>

      {/* Music Library Preview */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <Music className="w-5 h-5 text-violet-500" />
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Music Library
            </h2>
          </div>
          {musicItems.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('music')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              <span>All music</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {musicItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] p-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-[#0B0F1C]">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Add your local music collection
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Supports MP3, WAV, AAC, M4A, OGG, and FLAC with embedded cover art extraction.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenMedia}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white/10 hover:bg-slate-800 dark:hover:bg-white/15 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Import Audio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {musicItems.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                isActive={item.id === activeItemId}
                onPlay={onPlayItem}
                onAddToQueue={onAddToQueue}
                onAddToPlaylist={onAddToPlaylist}
                onDownload={onDownloadItem}
                onDelete={onDeleteItem}
              />
            ))}
          </div>
        )}
      </section>

      {/* Your Playlists Preview */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <ListMusic className="w-5 h-5 text-blue-500" />
            <h2 className="font-display font-semibold text-xl text-slate-900 dark:text-white">
              Your Playlists
            </h2>
          </div>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-xs font-medium text-slate-800 dark:text-white whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Playlist</span>
          </button>
        </div>

        {playlists.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center bg-white/50 dark:bg-white/[0.02]">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No playlists yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Organize your videos and songs into persistent playlists stored locally in IndexedDB.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {playlists.slice(0, 6).map((pl) => (
              <div
                key={pl.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/[0.07] flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onNavigate('playlists')}
                  className="min-w-0 flex-1 text-left"
                >
                  <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {pl.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {pl.itemIds.length} {pl.itemIds.length === 1 ? 'track' : 'tracks'}
                    {pl.description ? ` · ${pl.description}` : ''}
                  </p>
                </button>
                <button
                  type="button"
                  disabled={pl.itemIds.length === 0}
                  onClick={() => onPlayPlaylist(pl)}
                  aria-label={`Play ${pl.name}`}
                  className="w-10 h-10 rounded-xl bg-blue-600/15 hover:bg-blue-600 text-blue-600 dark:text-blue-400 hover:text-white disabled:opacity-30 flex items-center justify-center transition-colors shrink-0"
                >
                  <Play className="w-4 h-4 ml-0.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
