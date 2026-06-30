//! rclone.conf path resolution + direct on-disk read/write helpers.
//!
//! Reserved utilities. The app currently creates/edits remotes through the
//! rclone RC API (`config/create`, `config/delete`, `config/reload`), so these
//! direct-file helpers aren't wired into a command yet; `allow(dead_code)`
//! keeps the module warning-free until a direct-edit feature needs them.
#![allow(dead_code)]

use anyhow::Result;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

/// Resolve the path to `rclone.conf` inside the app data directory.
///
/// - Windows: `%APPDATA%\app.nimbusher\rclone.conf`
/// - macOS:   `~/Library/Application Support/app.nimbusher/rclone.conf`
/// - Linux:   `~/.local/share/app.nimbusher/rclone.conf` (or `$XDG_DATA_HOME`)
pub fn rclone_conf_path(app: &AppHandle) -> Result<PathBuf> {
    let dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&dir).ok();
    Ok(dir.join("rclone.conf"))
}

/// Read raw rclone.conf contents (returns empty string if missing).
pub fn read_conf(app: &AppHandle) -> Result<String> {
    let p = rclone_conf_path(app)?;
    if p.exists() {
        Ok(std::fs::read_to_string(p)?)
    } else {
        Ok(String::new())
    }
}

/// Write rclone.conf contents (atomically: write to .tmp then rename).
pub fn write_conf(app: &AppHandle, contents: &str) -> Result<()> {
    let p = rclone_conf_path(app)?;
    let tmp = p.with_extension("conf.tmp");
    std::fs::write(&tmp, contents)?;
    std::fs::rename(&tmp, &p)?;
    Ok(())
}
