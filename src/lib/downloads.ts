export type InstallerPlatform = 'windows-exe' | 'windows-msi' | 'android-apk';

export interface InstallerAsset {
  id: InstallerPlatform;
  label: string;
  extension: '.exe' | '.msi' | '.apk';
  filename: string;
  version: string;
  sizeBytes: number | null;
  url: string | null;
  available: boolean;
  source: 'local-dist' | 'github-release' | 'unavailable';
  unavailableReason?: string;
}

export interface ReleaseCatalog {
  checkedAt: number;
  repoSlug: string;
  assets: Record<InstallerPlatform, InstallerAsset>;
  error?: string;
}

const APP_VERSION = '1.0.0';
const REPO_STORAGE_KEY = 'my_player_release_repo';

export function getConfiguredRepoSlug(): string {
  const envRepo = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim();
  if (envRepo) return envRepo;
  if (typeof localStorage !== 'undefined') {
    return (localStorage.getItem(REPO_STORAGE_KEY) || '').trim();
  }
  return '';
}

export function setConfiguredRepoSlug(slug: string): void {
  if (typeof localStorage === 'undefined') return;
  const cleaned = slug.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  if (cleaned) {
    localStorage.setItem(REPO_STORAGE_KEY, cleaned);
  } else {
    localStorage.removeItem(REPO_STORAGE_KEY);
  }
}

interface LocalManifestEntry {
  version?: string;
  sizeBytes?: number;
  url?: string;
  filename?: string;
}

interface LocalManifest {
  version?: string;
  windowsExe?: LocalManifestEntry;
  windowsMsi?: LocalManifestEntry;
  androidApk?: LocalManifestEntry;
}

const LOCAL_CANDIDATES: Record<InstallerPlatform, { url: string; filename: string; label: string; ext: '.exe' | '.msi' | '.apk' }> = {
  'windows-exe': {
    url: '/downloads/MY_PLAYER_setup_x64.exe',
    filename: 'MY_PLAYER_setup_x64.exe',
    label: 'Windows Installer (.exe)',
    ext: '.exe',
  },
  'windows-msi': {
    url: '/downloads/MY_PLAYER_x64.msi',
    filename: 'MY_PLAYER_x64.msi',
    label: 'Windows Package (.msi)',
    ext: '.msi',
  },
  'android-apk': {
    url: '/downloads/MY_PLAYER.apk',
    filename: 'MY_PLAYER.apk',
    label: 'Android Package (.apk)',
    ext: '.apk',
  },
};

function makeUnavailableAsset(id: InstallerPlatform, reason: string): InstallerAsset {
  const meta = LOCAL_CANDIDATES[id];
  return {
    id,
    label: meta.label,
    extension: meta.ext,
    filename: meta.filename,
    version: APP_VERSION,
    sizeBytes: null,
    url: null,
    available: false,
    source: 'unavailable',
    unavailableReason: reason,
  };
}

/**
 * Verifies that a same-origin download URL actually serves a real binary
 * and NOT Vite's SPA HTML fallback (index.html).
 */
async function probeLocalBinary(
  url: string
): Promise<{ exists: boolean; sizeBytes: number | null }> {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    if (!res.ok) return { exists: false, sizeBytes: null };
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/xhtml')) {
      return { exists: false, sizeBytes: null };
    }
    const lenHeader = res.headers.get('content-length');
    const sizeBytes = lenHeader ? Number(lenHeader) : null;
    return {
      exists: true,
      sizeBytes: sizeBytes && Number.isFinite(sizeBytes) && sizeBytes > 0 ? sizeBytes : null,
    };
  } catch {
    return { exists: false, sizeBytes: null };
  }
}

async function fetchLocalManifest(): Promise<LocalManifest | null> {
  try {
    const res = await fetch('/downloads/manifest.json', { cache: 'no-store' });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as LocalManifest;
  } catch {
    return null;
  }
}

interface GitHubReleaseAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  assets?: GitHubReleaseAsset[];
}

export async function resolveReleaseCatalog(repoOverride?: string): Promise<ReleaseCatalog> {
  const repoSlug = (repoOverride !== undefined ? repoOverride : getConfiguredRepoSlug()).trim();
  const defaultReason =
    'No compiled installer binary is hosted on this server yet. Build the package via the GitHub Actions workflow (.github/workflows/) or attach a GitHub Release repository.';

  const assets: Record<InstallerPlatform, InstallerAsset> = {
    'windows-exe': makeUnavailableAsset('windows-exe', defaultReason),
    'windows-msi': makeUnavailableAsset('windows-msi', defaultReason),
    'android-apk': makeUnavailableAsset('android-apk', defaultReason),
  };

  // 1. Check local /downloads/manifest.json and direct /downloads/* binaries
  const manifest = await fetchLocalManifest();
  const platforms: InstallerPlatform[] = ['windows-exe', 'windows-msi', 'android-apk'];

  await Promise.all(
    platforms.map(async (id) => {
      const candidate = LOCAL_CANDIDATES[id];
      const manifestEntry =
        id === 'windows-exe'
          ? manifest?.windowsExe
          : id === 'windows-msi'
            ? manifest?.windowsMsi
            : manifest?.androidApk;

      const targetUrl = manifestEntry?.url || candidate.url;
      const probe = await probeLocalBinary(targetUrl);
      if (probe.exists) {
        assets[id] = {
          id,
          label: candidate.label,
          extension: candidate.ext,
          filename: manifestEntry?.filename || candidate.filename,
          version: manifestEntry?.version || manifest?.version || APP_VERSION,
          sizeBytes: probe.sizeBytes ?? manifestEntry?.sizeBytes ?? null,
          url: targetUrl,
          available: true,
          source: 'local-dist',
        };
      }
    })
  );

  // 2. If any asset is missing locally and a GitHub repo slug is configured, check GitHub Releases API
  let githubError: string | undefined;
  const missingAny = platforms.some((id) => !assets[id].available);

  if (missingAny && repoSlug) {
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repoSlug)) {
      githubError = 'Repository must use the "owner/repo" format.';
    } else {
      try {
        const res = await fetch(`https://api.github.com/repos/${repoSlug}/releases/latest`, {
          headers: { Accept: 'application/vnd.github+json' },
        });
        if (!res.ok) {
          githubError =
            res.status === 404
              ? `No published releases found for "${repoSlug}". Trigger a tag release (e.g. v1.0.0) in GitHub Actions first.`
              : `GitHub Releases lookup failed (HTTP ${res.status}).`;
        } else {
          const release = (await res.json()) as GitHubReleaseResponse;
          const version = (release.tag_name || APP_VERSION).replace(/^v/i, '');
          const releaseAssets = Array.isArray(release.assets) ? release.assets : [];

          const findAsset = (ext: string) =>
            releaseAssets.find((a) => a.name.toLowerCase().endsWith(ext) && a.size > 0);

          const exe = findAsset('.exe');
          if (!assets['windows-exe'].available && exe) {
            assets['windows-exe'] = {
              id: 'windows-exe',
              label: LOCAL_CANDIDATES['windows-exe'].label,
              extension: '.exe',
              filename: exe.name,
              version,
              sizeBytes: exe.size,
              url: exe.browser_download_url,
              available: true,
              source: 'github-release',
            };
          }

          const msi = findAsset('.msi');
          if (!assets['windows-msi'].available && msi) {
            assets['windows-msi'] = {
              id: 'windows-msi',
              label: LOCAL_CANDIDATES['windows-msi'].label,
              extension: '.msi',
              filename: msi.name,
              version,
              sizeBytes: msi.size,
              url: msi.browser_download_url,
              available: true,
              source: 'github-release',
            };
          }

          const apk = findAsset('.apk');
          if (!assets['android-apk'].available && apk) {
            assets['android-apk'] = {
              id: 'android-apk',
              label: LOCAL_CANDIDATES['android-apk'].label,
              extension: '.apk',
              filename: apk.name,
              version,
              sizeBytes: apk.size,
              url: apk.browser_download_url,
              available: true,
              source: 'github-release',
            };
          }
        }
      } catch {
        githubError = 'Unable to reach GitHub Releases API. Check your network connection.';
      }
    }
  }

  return {
    checkedAt: Date.now(),
    repoSlug,
    assets,
    error: githubError,
  };
}

/**
 * Executes a verified binary download.
 * Never downloads an HTML fallback page or reports fake success.
 */
export async function executeVerifiedDownload(
  asset: InstallerAsset,
  onProgress?: (percent: number | null) => void
): Promise<void> {
  if (!asset.available || !asset.url) {
    throw new Error(
      asset.unavailableReason ||
        `${asset.label} binary is not available on this server yet.`
    );
  }

  if (asset.source === 'github-release') {
    // GitHub Releases assets are pre-verified via GitHub API metadata;
    // browser_download_url redirects to GitHub's CDN for direct file download.
    onProgress?.(null);
    const a = document.createElement('a');
    a.href = asset.url;
    a.download = asset.filename;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  // Same-origin binary download with strict MIME check & streaming progress
  const res = await fetch(asset.url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Download failed (HTTP ${res.status}).`);
  }

  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    throw new Error(
      `The installer file "${asset.filename}" is not built or hosted in /downloads/ yet.`
    );
  }

  const total = Number(res.headers.get('content-length') || asset.sizeBytes || 0);
  if (!res.body) {
    const blob = await res.blob();
    if (blob.size === 0) throw new Error('Downloaded file was empty.');
    triggerBlobSave(blob, asset.filename);
    return;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      if (total > 0) {
        onProgress?.(Math.min(100, Math.round((received / total) * 100)));
      } else {
        onProgress?.(null);
      }
    }
  }

  if (received === 0) {
    throw new Error('Downloaded file was empty.');
  }

  const blob = new Blob(chunks as BlobPart[], { type: ct || 'application/octet-stream' });
  triggerBlobSave(blob, asset.filename);
}

function triggerBlobSave(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
