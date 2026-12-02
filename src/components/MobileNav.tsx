import React from 'react';
import {
  Clock,
  FolderOpen,
  Home,
  LayoutGrid,
  ListMusic,
  Settings,
} from 'lucide-react';
import type { NavSection } from '../types/media';
import { BrandLogo } from './BrandLogo';

interface MobileNavProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenMedia: () => void;
  pageTitle: string;
}

export const MobileTopBar: React.FC<MobileNavProps> = ({
  onOpenMedia,
  pageTitle,
}) => {
  return (
    <header className="md:hidden sticky top-0 z-30 h-13 px-4 flex items-center justify-between gap-3 bg-white/90 dark:bg-[#090C15]/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/[0.07]">
      <div className="flex items-center gap-2.5 min-w-0">
        <BrandLogo size={28} showWordmark={false} />
        <span className="font-display font-semibold text-base text-slate-900 dark:text-white truncate">
          {pageTitle}
        </span>
      </div>
      <button
        type="button"
        onClick={onOpenMedia}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-medium whitespace-nowrap shrink-0"
      >
        <FolderOpen className="w-3.5 h-3.5" />
        <span>Open</span>
      </button>
    </header>
  );
};

interface MobileBottomBarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  activeSection,
  onNavigate,
}) => {
  const isMediaSection =
    activeSection === 'all' || activeSection === 'videos' || activeSection === 'music';

  const tabs: Array<{
    id: NavSection;
    label: string;
    active: boolean;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', active: activeSection === 'home', icon: Home },
    { id: 'all', label: 'Library', active: isMediaSection, icon: LayoutGrid },
    { id: 'playlists', label: 'Playlists', active: activeSection === 'playlists', icon: ListMusic },
    { id: 'recent', label: 'Recent', active: activeSection === 'recent', icon: Clock },
    { id: 'settings', label: 'Settings', active: activeSection === 'settings', icon: Settings },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#090C15]/95 backdrop-blur-xl border-t border-slate-200 dark:border-white/[0.08] pb-safe"
    >
      <div className="grid grid-cols-5 h-15 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                tab.active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight leading-none">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
