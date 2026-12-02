# MY PLAYER — Your Media. Your World.

A universal, local-first video, music, and subtitle player built with React, TypeScript, Tailwind CSS, HTML5 Media APIs, and IndexedDB, configured for Web/PWA, Android (Capacitor 8 + Gradle), and Windows Desktop (Tauri v2).

## Core Capabilities

- **Universal Video Player**: Play local video files (MP4, WebM, MOV, OGV, and MKV where supported) with custom controls, playback speeds (`0.5x`–`2x`), Picture-in-Picture, Fullscreen, keyboard shortcuts, and automatic playback position resume.
- **Studio Music Player**: Supports MP3, WAV, AAC, M4A, OGG, and FLAC with header-slice ID3v2 / MP4 / FLAC metadata and embedded album artwork extraction, real-time Web Audio API frequency spectrum visualizer, shuffle, repeat (`off` / `all` / `one`), queue management, and Media Session API lockscreen/hardware controls.
- **Synchronized Subtitles**: Import `.srt` and `.vtt` files, switch tracks, toggle visibility, customize text size/color/backdrop/position, adjust subtitle sync delay (`-15s` to `+15s`), and export subtitle tracks.
- **Local-First Library & Playlists**: Drag-and-drop or File System Access API import, zero server uploads, IndexedDB persistence, persistent playlists with track reordering, and `.json` / `.m3u8` playlist export & JSON import.
- **Download Manager & PWA Install**: Verified installer download manager (`src/lib/downloads.ts`) supporting direct `/downloads/` binaries or live GitHub Releases (`VITE_GITHUB_REPO`), streaming progress, binary MIME validation, retry handling, and one-click PWA installation (`beforeinstallprompt`).

---

## Web Development & Build

### Prerequisites
- Node.js 22+
- npm 10+

### Install & Run Locally
```bash
npm install
npm run dev
```

### Type-Check & Production Web Build
```bash
npm run lint
npm run build
```

---

## Windows Desktop Build (Tauri v2)

The Tauri project (`src-tauri/`) is configured with desktop icons (`src-tauri/icons/`), NSIS (`.exe`), and WiX (`.msi`) bundling in `src-tauri/tauri.conf.json`.

### Automated CI Build (GitHub Actions)
- Workflow: `.github/workflows/build-windows.yml`
- Runs on `windows-latest`, builds `MY_PLAYER_setup_x64.exe` and `MY_PLAYER_x64.msi`, uploads workflow artifacts, and publishes them to GitHub Releases on `v*` tags.

### Local Windows Build Prerequisites & Command
- Rust (`rustup` stable toolchain) + Microsoft Visual Studio C++ Build Tools + WebView2 Runtime
```bash
npm run tauri:build
```
Outputs are generated under `src-tauri/target/release/bundle/nsis/` (`.exe`) and `src-tauri/target/release/bundle/msi/` (`.msi`).

---

## Android Build (Capacitor 8 + Gradle)

The Capacitor Android Gradle project is generated and configured under `android/` with Android 13+ scoped media permissions (`READ_MEDIA_VIDEO`, `READ_MEDIA_AUDIO`), legacy storage fallback, background playback permissions, Picture-in-Picture support, and optional release keystore signing in `android/app/build.gradle`.

### Automated CI Build (GitHub Actions)
- Workflow: `.github/workflows/build-android.yml`
- Runs on `ubuntu-latest` with Java 21 and Android SDK, syncs Capacitor (`npx cap sync android`), builds `MY_PLAYER.apk` via Gradle, uploads workflow artifacts, and publishes to GitHub Releases on `v*` tags.
- Optional repository secrets for signed release APKs: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

### Local Android Build
```bash
npm run cap:sync
cd android && ./gradlew assembleDebug
```

---

## Hosting Built Installers in the Web App

The Download MY PLAYER modal automatically resolves real binaries from either:
1. **Same-origin `public/downloads/`**: Place built binaries (`MY_PLAYER_setup_x64.exe`, `MY_PLAYER_x64.msi`, `MY_PLAYER.apk`) and an optional `manifest.json` inside `public/downloads/`.
2. **GitHub Releases**: Set `VITE_GITHUB_REPO="owner/repo"` in your build environment or connect a repository inside the Download modal.

> **Current Sandbox Note**: This Linux web build environment does not have Rust/Windows NSIS/WiX or Java/Android SDK installed, so compiled `.exe`, `.msi`, and `.apk` binaries are not pre-generated here. Trigger the GitHub Actions workflows or build on a machine with the respective toolchain to produce and publish the installers.
