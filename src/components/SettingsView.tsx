import React from 'react';
import {
  Download,
  Keyboard,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import type {
  PlaybackSpeed,
  PlayerSettings,
  SubtitleBackground,
  SubtitleColor,
  SubtitlePosition,
  SubtitleSize,
} from '../types/media';
import { KEYBOARD_SHORTCUTS } from './Dialogs';
import { getPlatformCapabilities } from '../lib/platform';

interface SettingsViewProps {
  settings: PlayerSettings;
  mediaCount: number;
  playlistCount: number;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => void;
  onResetSettings: () => void;
  onClearLibrary: () => void;
  onDownloadPlayer: () => void;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  mediaCount,
  playlistCount,
  onUpdateSettings,
  onResetSettings,
  onClearLibrary,
  onDownloadPlayer,
}) => {
  const platform = getPlatformCapabilities();

  const updateSubtitles = (patch: Partial<PlayerSettings['subtitles']>) => {
    onUpdateSettings({
      subtitles: {
        ...settings.subtitles,
        ...patch,
      },
    });
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Configure appearance, playback behavior, subtitle styling, and local privacy preferences.
        </p>
      </div>

      {/* Appearance & Playback */}
      <section className="rounded-2xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/[0.07] divide-y divide-slate-200 dark:divide-white/[0.07]">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Appearance Theme
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Dark mode is optimized for cinema viewing; switch to Light mode anytime.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] shrink-0">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                settings.theme === 'dark'
                  ? 'bg-[#121829] text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Default Playback Speed
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Applied automatically when starting a new video or audio file.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onUpdateSettings({ defaultSpeed: spd })}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums font-medium transition-colors ${
                  settings.defaultSpeed === spd
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Remember Playback Position
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Resume videos and long audio tracks from where you left off.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.rememberPosition}
            onClick={() => onUpdateSettings({ rememberPosition: !settings.rememberPosition })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.rememberPosition ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.rememberPosition ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Autoplay Next Track in Queue
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Automatically advance to the next item when playback completes.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoplayNext}
            onClick={() => onUpdateSettings({ autoplayNext: !settings.autoplayNext })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.autoplayNext ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.autoplayNext ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Subtitle Preferences */}
      <section className="rounded-2xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/[0.07] p-5 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Subtitle Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize rendering for imported .SRT and .VTT subtitle tracks.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.subtitles.enabled}
            onClick={() => updateSubtitles({ enabled: !settings.subtitles.enabled })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.subtitles.enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.subtitles.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Text Size
            </label>
            <select
              value={settings.subtitles.size}
              onChange={(e) => updateSubtitles({ size: e.target.value as SubtitleSize })}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Text Color
            </label>
            <select
              value={settings.subtitles.color}
              onChange={(e) => updateSubtitles({ color: e.target.value as SubtitleColor })}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            >
              <option value="white">Crisp White</option>
              <option value="yellow">Cinema Yellow</option>
              <option value="cyan">Electric Cyan</option>
              <option value="green">Soft Emerald</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Backdrop Style
            </label>
            <select
              value={settings.subtitles.background}
              onChange={(e) =>
                updateSubtitles({ background: e.target.value as SubtitleBackground })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            >
              <option value="subtle">Translucent Pill</option>
              <option value="solid">Solid Dark Box</option>
              <option value="none">Drop Shadow Only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Vertical Position
            </label>
            <select
              value={settings.subtitles.position}
              onChange={(e) =>
                updateSubtitles({ position: e.target.value as SubtitlePosition })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
            >
              <option value="bottom">Bottom</option>
              <option value="middle">Middle</option>
              <option value="top">Top</option>
            </select>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-white/[0.07]">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Current sync offset: {settings.subtitles.delaySeconds > 0 ? '+' : ''}
            {settings.subtitles.delaySeconds.toFixed(1)}s
          </span>
          <button
            type="button"
            onClick={() => updateSubtitles({ delaySeconds: 0 })}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            Reset sync delay to 0.0s
          </button>
        </div>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="rounded-2xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/[0.07] p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-blue-500" />
            <div>
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Keyboard Shortcuts
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Quick desktop controls when not typing in search or text fields.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.keyboardShortcutsEnabled}
            onClick={() =>
              onUpdateSettings({
                keyboardShortcutsEnabled: !settings.keyboardShortcutsEnabled,
              })
            }
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              settings.keyboardShortcutsEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.keyboardShortcutsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 pt-2 border-t border-slate-200 dark:border-white/[0.07]">
          {KEYBOARD_SHORTCUTS.map((sc) => (
            <div key={sc.action} className="py-1.5 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600 dark:text-slate-300">{sc.action}</span>
              <div className="flex items-center gap-1 shrink-0">
                {sc.keys.map((k) => (
                  <kbd
                    key={k}
                    className="px-1.5 py-0.5 text-[11px] font-mono rounded bg-slate-100 dark:bg-white/10 border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy, Runtime & Reset */}
      <section className="rounded-2xl bg-white dark:bg-[#0B0F1C] border border-slate-200 dark:border-white/[0.07] p-5 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
              Local-First Privacy & Runtime
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Running in <span className="font-medium text-slate-800 dark:text-slate-200">{platform.platformLabel}</span>.
              All {mediaCount} media records and {playlistCount} playlists stay strictly on your device in IndexedDB. Zero files are uploaded to external servers.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-white/[0.07] flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onDownloadPlayer}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-xs font-semibold text-white transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            Download / Install MY PLAYER
          </button>

          <button
            type="button"
            onClick={onResetSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Settings to Default
          </button>

          <button
            type="button"
            onClick={onClearLibrary}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-500/30 hover:bg-rose-500/10 text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Local Library & Playlists
          </button>
        </div>
      </section>
    </div>
  );
};
