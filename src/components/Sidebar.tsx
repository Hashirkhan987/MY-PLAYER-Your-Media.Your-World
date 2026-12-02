import React from 'react';
import {
  Clock,
  Download,
  Film,
  FolderOpen,
  Home,
  LayoutGrid,
  ListMusic,
  Music,
  Settings,
} from 'lucide-react';
import type { NavSection } from '../types/media';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenMedia: () => void;
  onDownloadPlayer: () => void;
  counts: {
    all: number;
    videos: number;
    music: number;
    playlists: number;
    recent: number;
  };
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'all', label: 'All Media', icon: LayoutGrid },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'recent', label: 'Recently Played', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onNavigate,
  onOpenMedia,
  onDownloadPlayer,
  counts,
}) => {
  const getCount = (id: NavSection): number | undefined => {
    if (id === 'all') return counts.all;
    if (id === 'videos') return counts.videos;
    if (id === 'music') return counts.music;
    if (id === 'playlists') return counts.playlists;
    if (id === 'recent') return counts.recent;
    return undefined;
  };

  return (
    <aside className="hidden md:flex flex-col w-60 shrink-0 h-screen sticky top-0 bg-white/90 dark:bg-[#090C15]/95 backdrop-blur-xl border-r border-slate-200 dark:border-white/[0.07] p-4 select-none">
      <div className="px-2 pt-1 pb-5">
        <BrandLogo size={34} />
      </div>

      <button
        type="button"
        onClick={onOpenMedia}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-medium shadow-lg shadow-blue-600/20 transition-all active:scale-[0.98] whitespace-nowrap"
      >
        <FolderOpen className="w-4 h-4 shrink-0" />
        <span>Open Media</span>
      </button>

      <nav className="mt-6 flex-1 space-y-1" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const count = getCount(item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600/12 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof count === 'number' && count > 0 && (
                <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 ml-2">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="pt-4 mt-4 border-t border-slate-200 dark:border-white/[0.07] space-y-3">
        <button
          type="button"
          onClick={onDownloadPlayer}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.05] text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-blue-500 shrink-0" />
          <span>Download Player</span>
        </button>
        <p className="px-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Drag and drop videos, music, or .srt / .vtt subtitles anywhere.
        </p>
      </div>
    </aside>
  );
};
