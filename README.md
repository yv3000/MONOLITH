# MONOLITH

A unified multi-cloud storage manager for the desktop. One window, every cloud.

MONOLITH wraps [`rclone`](https://rclone.org) (MIT) with a Tauri v2 + React 19 GUI. It runs entirely on the user's computer: cloud credentials stay in the local `rclone.conf`, transfers go directly through rclone, and no MONOLITH server or subscription is required.

## Features

- Bundled rclone binary and an automatically managed local RC daemon
- Random loopback port plus a fresh per-session password; no hard-coded port
- First-class connection for Google Drive, Dropbox, OneDrive, Box, pCloud, MEGA, and Yandex Disk
- Combine two or more clouds into one pool (rclone union + chunker); large files are split into 1 GB chunks across the accounts with the most free space
- Existing rclone remotes for other supported backends are discovered from `rclone.conf`
- List and grid file browsing with virtualized large lists
- Native file picker uploads and native save-dialog downloads
- Same-cloud and cross-cloud copy/move with drag-and-drop
- Live transfer jobs with bytes, speed, ETA, and indeterminate scan progress
- Images, PDF, text, and code previews through authenticated `--rc-serve`
- Unified search with per-provider timeout and partial results
- Light, dark, and system themes with pre-paint restoration
- Local settings and editable upload-routing rules (rules are stored but are not yet auto-applied)

## Architecture

```text
┌──────────────────────────────────────────────────────────────┐
│                       Tauri process                          │
│                                                              │
│   ┌──────────────────┐         ┌──────────────────────────┐  │
│   │ Rust backend     │ spawn   │ rclone rcd child         │  │
│   │ src-tauri/       │────────▶│ 127.0.0.1:<random>       │  │
│   └────────┬─────────┘         └──────────────┬───────────┘  │
│            │ Tauri commands/events            │ RC HTTP      │
│   ┌────────▼─────────────────────────────────▼───────────┐   │
│   │ React 19 frontend                                   │   │
│   │ Zustand · TanStack Query/Virtual · Tailwind v4      │   │
│   └──────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

At startup the Rust process:

1. Selects a free `127.0.0.1` port.
2. Generates fresh RC Basic-auth credentials.
3. starts bundled `rclone rcd --rc-serve` without a visible Windows console.
4. Emits the URL and credentials through the `rclone:auth` Tauri event.
5. Stops and reaps the child before the app window is destroyed.

The frontend always uses the emitted URL. It never assumes rclone's conventional port `5572`.

## Prerequisites

| Tool | Supported baseline |
|---|---|
| Node.js | 22 LTS or newer |
| Rust | 1.88 or newer |
| Windows | Windows 10/11 with WebView2 and MSVC Build Tools |
| macOS | Xcode Command Line Tools |
| Linux | [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) including WebKitGTK |

Install JavaScript dependencies from the committed lockfile:

```bash
npm install
```

## Install the bundled rclone binary

The binary is intentionally git-ignored. MONOLITH is tested with rclone **v1.74.4**; use v1.72.1 or newer and place it under `src-tauri/binaries/` with the exact target-triple filename.

| Platform | Required filename |
|---|---|
| Windows x64 | `rclone-x86_64-pc-windows-msvc.exe` |
| Windows ARM64 | `rclone-aarch64-pc-windows-msvc.exe` |
| macOS Intel | `rclone-x86_64-apple-darwin` |
| macOS Apple Silicon | `rclone-aarch64-apple-darwin` |
| Linux x64 | `rclone-x86_64-unknown-linux-gnu` |
| Linux ARM64 | `rclone-aarch64-unknown-linux-gnu` |

### Windows x64 (PowerShell)

```powershell
$version = "1.74.4"
$archive = "$env:TEMP\rclone-v$version-windows-amd64.zip"
$expanded = "$env:TEMP\rclone-v$version"
Invoke-WebRequest "https://downloads.rclone.org/v$version/rclone-v$version-windows-amd64.zip" -OutFile $archive
Remove-Item $expanded -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive $archive -DestinationPath $expanded
New-Item src-tauri\binaries -ItemType Directory -Force | Out-Null
Copy-Item "$expanded\rclone-v$version-windows-amd64\rclone.exe" "src-tauri\binaries\rclone-x86_64-pc-windows-msvc.exe"
.\src-tauri\binaries\rclone-x86_64-pc-windows-msvc.exe version
```

### macOS Apple Silicon

```bash
version=1.74.4
curl -LO "https://downloads.rclone.org/v${version}/rclone-v${version}-osx-arm64.zip"
unzip "rclone-v${version}-osx-arm64.zip"
mkdir -p src-tauri/binaries
cp "rclone-v${version}-osx-arm64/rclone" src-tauri/binaries/rclone-aarch64-apple-darwin
chmod +x src-tauri/binaries/rclone-aarch64-apple-darwin
src-tauri/binaries/rclone-aarch64-apple-darwin version
```

### Linux x64

```bash
version=1.74.4
curl -LO "https://downloads.rclone.org/v${version}/rclone-v${version}-linux-amd64.zip"
unzip "rclone-v${version}-linux-amd64.zip"
mkdir -p src-tauri/binaries
cp "rclone-v${version}-linux-amd64/rclone" src-tauri/binaries/rclone-x86_64-unknown-linux-gnu
chmod +x src-tauri/binaries/rclone-x86_64-unknown-linux-gnu
src-tauri/binaries/rclone-x86_64-unknown-linux-gnu version
```

Official downloads and checksums are at <https://rclone.org/downloads/>.

## Run in development

```bash
npm run tauri:dev
```

The Dashboard should appear after the local daemon health check. Click **Connect cloud** to create a remote. OAuth providers open the system browser; key-based credentials are submitted directly to the local rclone process. `config/create` and `config/delete` update the running daemon immediately—there is no `config/reload` RC endpoint.

## Checks

```bash
npm run check
npx tsc -p tsconfig.json --noEmit
npm run build

cd src-tauri
cargo fmt --all -- --check
cargo test
cargo clippy --all-targets --all-features -- -D warnings
```

`npm run check` is test-framework-free and guards the MONOLITH namespace, drag MIME contract, route/preview encoding, theme persistence key, drag action semantics, and remote-name / combine-upstream helpers.

## Production builds

```bash
npm run tauri:build
```

To compile the optimized executable without installers:

```bash
npm run tauri -- build --no-bundle
```

Expected bundle locations include:

| Platform | Artifact |
|---|---|
| Windows | `src-tauri/target/release/bundle/msi/MONOLITH_1.0.0_x64_en-US.msi` and/or an NSIS `.exe` |
| macOS | `src-tauri/target/release/bundle/dmg/MONOLITH_1.0.0_*.dmg` |
| Linux | `src-tauri/target/release/bundle/{appimage,deb,rpm}/MONOLITH_1.0.0_*` |

Signing/notarization and clean-machine installer tests are release-environment responsibilities.

## Local data

Tauri derives the application data directory from `app.monolith`:

| OS | Directory |
|---|---|
| Windows | `%APPDATA%\app.monolith\` |
| macOS | `~/Library/Application Support/app.monolith/` |
| Linux | `$XDG_DATA_HOME/app.monolith/` or `~/.local/share/app.monolith/` |

Files stored there:

- `rclone.conf` — remote definitions and credentials
- `rclone.log` — current daemon log
- `settings.json` — application preferences and routing-rule definitions

Changing from the previous application identifier creates a new app-data location. Move an old `rclone.conf` manually only if you trust and intend to reuse that configuration.

## Controls

| Input | Action |
|---|---|
| `Mod+B` | Toggle sidebar |
| `Ctrl/Cmd+K` | Search all connected clouds |
| `Esc` | Close the active modal/search |
| Double-click or Enter | Open folder / preview file |
| `Ctrl/Cmd+click` | Multi-select |
| Drag within one cloud | Move; hold Alt to copy |
| Drag between clouds | Copy; hold Alt to move |

## Key files

| Layer | Path |
|---|---|
| Tauri entry/lifecycle | `src-tauri/src/lib.rs` |
| rclone daemon | `src-tauri/src/rclone/daemon.rs` |
| Rust RC client | `src-tauri/src/rclone/rc_client.rs` |
| Tauri commands | `src-tauri/src/commands/` |
| TypeScript RC client | `src/lib/rclone/client.ts` |
| RC operations | `src/lib/rclone/operations.ts` |
| Zustand stores | `src/stores/` |
| Routes | `src/routes/` |

## Cross-platform release checklist

- **Windows:** verify no child console flash, native dialogs, root/space/deep paths, WebView2, MSI/NSIS installation, and process cleanup during an active transfer.
- **macOS:** verify executable permissions, Gatekeeper behavior, signing/notarization, DMG installation, and each target architecture.
- **Linux:** verify executable permissions, WebKitGTK requirements, AppImage portability, and `.deb`/`.rpm` installation on clean distributions.

## License

MIT. Bundled rclone is distributed under its own MIT license; see <https://github.com/rclone/rclone/blob/master/COPYING>.
