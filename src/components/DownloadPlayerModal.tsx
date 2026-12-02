import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Laptop,
  Loader2,
  Monitor,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { formatFileSize } from '../lib/formatters';
import {
  executeVerifiedDownload,
  getConfiguredRepoSlug,
  resolveReleaseCatalog,
  setConfiguredRepoSlug,
  type InstallerAsset,
  type InstallerPlatform,
  type ReleaseCatalog,
} from '../lib/downloads';

interface DownloadPlayerModalProps {
  open: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallPWA: () => Promise<boolean>;
  onClose: () => void;
}

type PlatformTab = 'windows' | 'android' | 'app';

interface DownloadOpState {
  status: 'idle' | 'downloading' | 'success' | 'error';
  progress: number | null;
  error?: string;
}

export const DownloadPlayerModal: React.FC<DownloadPlayerModalProps> = ({
  open,
  isInstallable,
  isInstalled,
  isIOS,
  onInstallPWA,
  onClose,
}) => {
  const [tab, setTab] = useState<PlatformTab>('windows');
  const [catalog, setCatalog] = useState<ReleaseCatalog | null>(null);
  const [checkingCatalog, setCheckingCatalog] = useState(false);
  const [repoInput, setRepoInput] = useState(() => getConfiguredRepoSlug());
  const [showSourceConfig, setShowSourceConfig] = useState(false);

  const [opStates, setOpStates] = useState<Record<InstallerPlatform, DownloadOpState>>({
    'windows-exe': { status: 'idle', progress: null },
    'windows-msi': { status: 'idle', progress: null },
    'android-apk': { status: 'idle', progress: null },
  });

  const refreshCatalog = useCallback(async (repoSlug?: string) => {
    setCheckingCatalog(true);
    try {
      const next = await resolveReleaseCatalog(repoSlug);
      setCatalog(next);
    } finally {
      setCheckingCatalog(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      refreshCatalog();
      setOpStates({
        'windows-exe': { status: 'idle', progress: null },
        'windows-msi': { status: 'idle', progress: null },
        'android-apk': { status: 'idle', progress: null },
      });
    }
  }, [open, refreshCatalog]);

  const handleDownloadAsset = async (asset: InstallerAsset) => {
    setOpStates((prev) => ({
      ...prev,
      [asset.id]: { status: 'downloading', progress: 0, error: undefined },
    }));

    try {
      await executeVerifiedDownload(asset, (pct) => {
        setOpStates((prev) => ({
          ...prev,
          [asset.id]: { status: 'downloading', progress: pct },
        }));
      });
      setOpStates((prev) => ({
        ...prev,
        [asset.id]: { status: 'success', progress: 100 },
      }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to download this installer package.';
      setOpStates((prev) => ({
        ...prev,
        [asset.id]: { status: 'error', progress: null, error: message },
      }));
    }
  };

  if (!open) return null;

  const renderInstallerCard = (asset: InstallerAsset | undefined, fallbackTitle: string) => {
    if (!asset) {
      return (
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 flex items-center gap-3">
          <Loader2 className="w-4 h-4 text-blue-500 animate-spin shrink-0" />
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Checking {fallbackTitle} build availability...
          </span>
        </div>
      );
    }

    const op = opStates[asset.id];
    const isBusy = op.status === 'downloading';

    return (
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {asset.label}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
              v{asset.version}
              {asset.sizeBytes ? ` · ${formatFileSize(asset.sizeBytes)}` : ''}
              {' · '}
              {asset.filename}
            </p>
          </div>

          <button
            type="button"
            disabled={isBusy || checkingCatalog}
            onClick={() => handleDownloadAsset(asset)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[40px] rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-50 text-white text-xs font-semibold shadow-md shadow-blue-600/20 transition-all whitespace-nowrap shrink-0"
          >
            {isBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {op.progress !== null ? `Downloading ${op.progress}%` : 'Starting download...'}
                </span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download {asset.extension.toUpperCase()}</span>
              </>
            )}
          </button>
        </div>

        {/* Real Verified Success State */}
        {op.status === 'success' && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Download started for {asset.filename}.</span>
          </div>
        )}

        {/* Real Error State + Retry Option */}
        {op.status === 'error' && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{op.error}</span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await refreshCatalog();
                const latest = catalog?.assets[asset.id] || asset;
                await handleDownloadAsset(latest);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* Proactive Unavailable Build Notice (when binary hasn't been built/uploaded yet) */}
        {op.status === 'idle' && !asset.available && !checkingCatalog && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Installer package not yet published on this server. Build via GitHub Actions or attach your GitHub Release repository below, then click Retry.
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-player-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0D1221] border border-slate-200 dark:border-white/10 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-4 sticky top-0 bg-white dark:bg-[#0D1221] z-10">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size={30} showWordmark={false} />
            <div className="min-w-0">
              <h2
                id="download-player-title"
                className="font-display font-bold text-lg text-slate-900 dark:text-white truncate"
              >
                Download MY PLAYER
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Download native installers or install directly as an offline app
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Platform Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => setTab('windows')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'windows'
                  ? 'bg-white dark:bg-[#161E34] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Windows
            </button>
            <button
              type="button"
              onClick={() => setTab('android')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'android'
                  ? 'bg-white dark:bg-[#161E34] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Android
            </button>
            <button
              type="button"
              onClick={() => setTab('app')}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'app'
                  ? 'bg-white dark:bg-[#161E34] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
              Install App
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {tab === 'windows' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Desktop app for Windows 10 & Windows 11 (x64, Tauri v2).
                </p>
                <button
                  type="button"
                  disabled={checkingCatalog}
                  onClick={() => refreshCatalog()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3 h-3 ${checkingCatalog ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {renderInstallerCard(catalog?.assets['windows-exe'], 'Windows .exe installer')}
              {renderInstallerCard(catalog?.assets['windows-msi'], 'Windows .msi installer')}
            </>
          )}

          {tab === 'android' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Native Android package (APK, Capacitor 8, Android 7.0+).
                </p>
                <button
                  type="button"
                  disabled={checkingCatalog}
                  onClick={() => refreshCatalog()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3 h-3 ${checkingCatalog ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {renderInstallerCard(catalog?.assets['android-apk'], 'Android .apk package')}
            </>
          )}

          {tab === 'app' && (
            <div className="space-y-4">
              {isInstalled ? (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      MY PLAYER is installed
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      You are running MY PLAYER as a standalone offline-ready application.
                    </p>
                  </div>
                </div>
              ) : isInstallable ? (
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Ready for One-Click App Install
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      Install MY PLAYER directly onto your desktop or mobile home screen for offline shell caching, standalone window mode, and instant launch.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const accepted = await onInstallPWA();
                      if (accepted) onClose();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/20"
                  >
                    <Download className="w-4 h-4" />
                    Install App
                  </button>
                </div>
              ) : isIOS ? (
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Install on iPhone or iPad
                  </h3>
                  <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> to launch MY PLAYER full screen.</li>
                  </ol>
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Automatic Install Unavailable in This Browser
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Open your browser menu (Chrome, Edge, or Brave) and select{' '}
                    <strong>Install MY PLAYER</strong> or click the install icon in the address bar. On Android browsers, tap <strong>Add to Home screen</strong>.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Optional GitHub Release Source Configuration for Windows / Android tabs */}
          {(tab === 'windows' || tab === 'android') && (
            <div className="pt-3 border-t border-slate-200 dark:border-white/[0.07]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {catalog?.repoSlug
                    ? `Release source: github.com/${catalog.repoSlug}`
                    : 'Looking in /downloads/ or linked GitHub Release'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSourceConfig((v) => !v)}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  {showSourceConfig ? 'Hide source' : 'Configure GitHub Release'}
                </button>
              </div>

              {catalog?.error && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{catalog.error}</p>
              )}

              {showSourceConfig && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setConfiguredRepoSlug(repoInput);
                    refreshCatalog(repoInput);
                  }}
                  className="mt-3 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder="owner/repo (e.g. username/my-player)"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={checkingCatalog}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-medium whitespace-nowrap"
                  >
                    Connect
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
