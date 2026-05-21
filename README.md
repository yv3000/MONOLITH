# NimbusHer

A unified multi-cloud storage manager for the desktop. One window, every cloud.

NimbusHer wraps [`rclone`](https://rclone.org) (MIT) with a beautiful Tauri v2 + React 19 GUI. Connect Google Drive, Dropbox, OneDrive, S3, B2, R2, Box, Mega, FTP, SFTP, WebDAV, and 60+ more — browse, upload, download, and move files across them with cross-cloud drag-and-drop.

- **Zero server costs.** Everything runs on your machine.
- **Your data, your machine.** Tokens stored locally in `rclone.conf`.
- **100% free.** No subscriptions, no telemetry, no vendor lock-in.

---

## Features

- Bundled `rclone` binary; auto-starts a local RC API daemon (`rclone rcd`) on launch
- Connect any of the 70+ rclone backends (OAuth flow handled automatically)
- File manager with list + grid views, virtual scrolling for 10k+ files
- Cross-cloud move/copy via drag-and-drop (drop to a folder = move; Alt-drop = copy)
- Floating job panel with live progress (bytes / speed / ETA)
- Storage dashboard with combined donut chart + per-cloud usage bars
- Inline preview for images / PDF / text / code
- Smart upload routing rules (size / extension / name based) — UI scaffolded, engine WIP
- Native title bar, keyboard shortcuts (`Mod+B` toggle sidebar, `Esc` close modal)

---

## Quick start

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 22 LTS |
| Rust | 1.77+ (stable toolchain) |
| Tauri CLI | `npm i -g @tauri-apps/cli@latest` (or use `npx tauri`) |
| Platform deps | macOS: Xcode CLT • Linux: see [Tauri prereqs](https://v2.tauri.app/start/prerequisites/) • Windows: WebView2 (preinstalled on 11) |

### 1. Install Rust

```bash
# macOS / Linux
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Windows: https://www.rust-lang.org/tools/install
```

### 2. Install JS dependencies

```bash
npm install
```

### 3. Download the bundled rclone binary

NimbusHer ships rclone inside the app bundle. Download the binary for your dev platform from <https://rclone.org/downloads/> (v1.72.1 or newer) and place it under `src-tauri/binaries/` with the **exact** filename for your target triple:

| Platform | Filename |
|----------|----------|
| Windows x64 | `rclone-x86_64-pc-windows-msvc.exe` |
| Windows ARM64 | `rclone-aarch64-pc-windows-msvc.exe` |
| macOS Intel | `rclone-x86_64-apple-darwin` |
| macOS Apple Silicon | `rclone-aarch64-apple-darwin` |
| Linux x64 | `rclone-x86_64-unknown-linux-gnu` |
| Linux ARM64 | `rclone-aarch64-unknown-linux-gnu` |

Helper scripts:

```bash
# macOS Apple Silicon
mkdir -p src-tauri/binaries
curl -L -o /tmp/rclone.zip https://downloads.rclone.org/rclone-current-osx-arm64.zip
unzip -j /tmp/rclone.zip '*/rclone' -d src-tauri/binaries
mv src-tauri/binaries/rclone src-tauri/binaries/rclone-aarch64-apple-darwin
chmod +x src-tauri/binaries/rclone-aarch64-apple-darwin
```

```bash
# Linux x64
mkdir -p src-tauri/binaries
curl -L -o /tmp/rclone.zip https://downloads.rclone.org/rclone-current-linux-amd64.zip
unzip -j /tmp/rclone.zip '*/rclone' -d src-tauri/binaries
mv src-tauri/binaries/rclone src-tauri/binaries/rclone-x86_64-unknown-linux-gnu
chmod +x src-tauri/binaries/rclone-x86_64-unknown-linux-gnu
```

```powershell
# Windows x64 (PowerShell)
mkdir src-tauri\binaries -Force
Invoke-WebRequest -Uri https://downloads.rclone.org/rclone-current-windows-amd64.zip -OutFile $env:TEMP\rclone.zip
Expand-Archive $env:TEMP\rclone.zip -DestinationPath $env:TEMP\rclone
Move-Item "$env:TEMP\rclone\*\rclone.exe" src-tauri\binaries\rclone-x86_64-pc-windows-msvc.exe
```

> The binaries are git-ignored; you (and your CI) need to download them per platform you target.

### 4. Run in development

```bash
npm run tauri:dev
```

The first launch:
1. Spawns `rclone rcd` on `127.0.0.1:5572` with a fresh random RC API password
2. Emits the auth credentials to the frontend via the `rclone:auth` Tauri event
3. Drops you on the Dashboard. Click **Connect cloud** to add your first remote.

### 5. Build production installers

```bash
npm run tauri:build
```

Output:

| Platform | Artifact |
|----------|----------|
| Windows | `src-tauri/target/release/bundle/msi/NimbusHer_1.0.0_x64_en-US.msi` |
| macOS | `src-tauri/target/release/bundle/dmg/NimbusHer_1.0.0_aarch64.dmg` |
| Linux | `src-tauri/target/release/bundle/{appimage,deb,rpm}/NimbusHer-1.0.0…` |

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                       Tauri Process                          │
│                                                              │
│   ┌──────────────────┐         ┌──────────────────────────┐  │
│   │   Rust backend   │ spawn   │    rclone rcd (child)    │  │
│   │   (src-tauri/)   │────────▶│  127.0.0.1:5572 + auth   │  │
│   └────────┬─────────┘         └──────────────┬───────────┘  │
│            │ Tauri commands                   │              │
│            │ + events                         │ direct HTTP  │
│   ┌────────▼─────────────────────────────────▼───────────┐   │
│   │           React 19 frontend (src/)                   │   │
│   │   • Zustand stores                                   │   │
│   │   • TanStack Query (file lists, about)               │   │
│   │   • TanStack Virtual (10k+ rows)                     │   │
│   │   • shadcn/ui + Tailwind v4                          │   │
│   └──────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

Key files:

| Layer | Path |
|-------|------|
| Tauri entry | `src-tauri/src/lib.rs` |
| rclone daemon spawn | `src-tauri/src/rclone/daemon.rs` |
| RC API client (Rust) | `src-tauri/src/rclone/rc_client.rs` |
| Tauri commands | `src-tauri/src/commands/` |
| RC API client (TS) | `src/lib/rclone/client.ts` |
| Zustand stores | `src/stores/` |
| Routes | `src/routes/` |

The frontend talks to the rclone RC API directly over `localhost:5572` for low latency on file listings and progress polling. Provider OAuth and process lifecycle are handled in Rust.

---

## Where things live on disk

| OS | rclone.conf |
|----|-------------|
| Windows | `%APPDATA%\app.nimbusher\rclone.conf` |
| macOS | `~/Library/Application Support/app.nimbusher/rclone.conf` |
| Linux | `~/.local/share/app.nimbusher/rclone.conf` (`$XDG_DATA_HOME`) |

App settings live next to it as `settings.json`.

---

## Adding a new cloud

### OAuth providers (Drive, Dropbox, OneDrive, Box, pCloud)

Click **+ Add cloud** in the sidebar → pick provider → give it a name → click **Connect**. rclone opens your browser, you authorize, the token is written to `rclone.conf`, and the daemon hot-reloads.

### Key-based providers (S3, B2, R2, Azure, GCS, FTP, SFTP, WebDAV, MEGA)

Same flow, but the modal will prompt for backend-specific credentials. Values are sent only to the local rclone daemon; nothing leaves your machine.

---

## Keyboard shortcuts

| Combo | Action |
|-------|--------|
| `Mod+B` | Toggle sidebar |
| `Esc` | Close modal |
| Double-click | Open folder / preview file |
| `Ctrl/Cmd+click` | Multi-select |
| Drag + drop | Move (cross-cloud) |
| `Alt`+drag + drop | Copy (cross-cloud) |

---

## Project scripts

```bash
npm run dev            # Vite only (no Tauri shell)
npm run build          # tsc --noEmit + vite build
npm run preview        # serve built /dist
npm run tauri:dev      # full desktop app, hot-reload
npm run tauri:build    # production installer
```

---

## License

MIT. rclone is bundled under its own MIT license — see <https://github.com/rclone/rclone/blob/master/COPYING>.
