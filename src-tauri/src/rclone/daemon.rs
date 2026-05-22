use anyhow::{anyhow, Result};
use once_cell::sync::OnceCell;
use parking_lot::Mutex;
use std::path::{Path, PathBuf};
use std::process::{Child, Stdio};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

/// Stored RC API auth credentials. Generated fresh each daemon start.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct RcloneRcAuth {
    pub url: String,
    pub user: String,
    pub password: String,
}

/// Process handle for the spawned rclone daemon. Never moved across threads
/// directly — we use a mutex to allow `kill` from anywhere.
static RCLONE_PROCESS: OnceCell<Mutex<Option<Child>>> = OnceCell::new();

fn process_slot() -> &'static Mutex<Option<Child>> {
    RCLONE_PROCESS.get_or_init(|| Mutex::new(None))
}

/// Resolve path to bundled rclone binary for the running platform.
///
/// Looks in `<resource_dir>/binaries/` first (production bundle), then falls
/// back to `<project>/src-tauri/binaries/` for `tauri dev`.
pub fn get_rclone_binary_path(app: &AppHandle) -> Result<PathBuf> {
    let binary_name = if cfg!(target_os = "windows") {
        if cfg!(target_arch = "aarch64") {
            "rclone-aarch64-pc-windows-msvc.exe"
        } else {
            "rclone-x86_64-pc-windows-msvc.exe"
        }
    } else if cfg!(target_os = "macos") {
        if cfg!(target_arch = "aarch64") {
            "rclone-aarch64-apple-darwin"
        } else {
            "rclone-x86_64-apple-darwin"
        }
    } else if cfg!(target_arch = "aarch64") {
        "rclone-aarch64-unknown-linux-gnu"
    } else {
        "rclone-x86_64-unknown-linux-gnu"
    };

    // 1) bundled resource dir (production)
    let resource_dir = app
        .path()
        .resource_dir()
        .map_err(|e| anyhow!("resource_dir error: {e}"))?;
    let bundled = resource_dir.join("binaries").join(binary_name);
    if bundled.exists() {
        ensure_executable(&bundled)?;
        return Ok(bundled);
    }

    // 2) dev fallback: walk up from CARGO_MANIFEST_DIR to find src-tauri/binaries
    if let Ok(manifest_dir) = std::env::var("CARGO_MANIFEST_DIR") {
        let dev = PathBuf::from(manifest_dir).join("binaries").join(binary_name);
        if dev.exists() {
            ensure_executable(&dev)?;
            return Ok(dev);
        }
    }

    // 3) cwd fallback: ./src-tauri/binaries/<name>
    let cwd_dev = std::env::current_dir()
        .ok()
        .map(|c| c.join("src-tauri").join("binaries").join(binary_name));
    if let Some(p) = cwd_dev {
        if p.exists() {
            ensure_executable(&p)?;
            return Ok(p);
        }
    }

    Err(anyhow!(
        "rclone binary `{}` not found. Drop it into src-tauri/binaries/ (see README).",
        binary_name
    ))
}

fn ensure_executable(_path: &Path) -> Result<()> {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mut perms = std::fs::metadata(_path)?.permissions();
        if perms.mode() & 0o111 == 0 {
            perms.set_mode(0o755);
            std::fs::set_permissions(_path, perms)?;
        }
    }
    Ok(())
}

/// Start rclone daemon (`rclone rcd`) on `localhost:5572`.
///
/// Generates a random password each start, stores it in app state, and emits
/// `rclone:auth` event so the frontend can talk directly to the RC API.
pub async fn start_daemon(app: &AppHandle, config_path: &Path) -> Result<()> {
    // If a previous child handle is still in the slot but has actually exited
    // (e.g. port conflict on prior run), clear it so we can respawn.
    {
        let mut slot = process_slot().lock();
        if let Some(child) = slot.as_mut() {
            match child.try_wait() {
                Ok(None) => {
                    log::warn!("rclone daemon already running, skipping start");
                    return Ok(());
                }
                _ => {
                    log::info!("clearing dead rclone process slot");
                    let _ = slot.take();
                }
            }
        }
    }

    // Pick a free port dynamically. Asks the OS for any available port, then
    // releases it; rclone will rebind microseconds later. Avoids stale
    // TIME_WAIT / orphan processes locking a fixed port across dev sessions.
    let port: u16 = {
        let listener = std::net::TcpListener::bind("127.0.0.1:0")
            .map_err(|e| anyhow!("failed to find a free port: {e}"))?;
        listener.local_addr()?.port()
    };
    let rc_addr = format!("127.0.0.1:{port}");
    log::info!("rclone will bind {rc_addr}");

    let binary = get_rclone_binary_path(app)?;
    log::info!("starting rclone daemon: {:?}", binary);

    // Generate random 24-char password (uuid v4 hex) for RC API basic auth.
    let pw = uuid::Uuid::new_v4().simple().to_string();
    let rc_password: String = pw.chars().take(24).collect();
    let rc_user = "nimbusher".to_string();

    // Ensure config file exists (rclone will create on first write but be safe).
    if let Some(parent) = config_path.parent() {
        std::fs::create_dir_all(parent).ok();
    }
    if !config_path.exists() {
        std::fs::write(config_path, "").ok();
    }

    // Path for rclone's own log file (used to surface startup errors).
    let log_path = config_path
        .parent()
        .map(|p| p.join("rclone.log"))
        .ok_or_else(|| anyhow!("config path has no parent dir"))?;
    // Truncate previous log so we only see this run's output.
    let _ = std::fs::write(&log_path, "");

    let config_str = config_path
        .to_str()
        .ok_or_else(|| anyhow!("non-utf8 config path"))?;
    let log_str = log_path
        .to_str()
        .ok_or_else(|| anyhow!("non-utf8 log path"))?;

    let mut cmd = std::process::Command::new(&binary);
    cmd.args([
        "rcd",
        "--rc-addr",
        &rc_addr,
        "--rc-user",
        &rc_user,
        "--rc-pass",
        &rc_password,
        "--rc-allow-origin",
        "*",
        "--config",
        config_str,
        "--log-file",
        log_str,
        "--log-level",
        "INFO",
        "--transfers",
        "4",
        "--checkers",
        "8",
    ])
    .stdout(Stdio::null())
    .stderr(Stdio::null());

    // On Windows, hide the console window of the spawned rclone child.
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let child = cmd
        .spawn()
        .map_err(|e| anyhow!("failed to spawn rclone: {e}"))?;
    *process_slot().lock() = Some(child);

    // Poll until ready; if it times out or rclone exited, surface its log.
    if let Err(e) = wait_for_daemon_ready(port, &rc_user, &rc_password).await {
        let log_tail = read_log_tail(&log_path, 30);
        let exit_info = {
            let mut slot = process_slot().lock();
            if let Some(child) = slot.as_mut() {
                child
                    .try_wait()
                    .ok()
                    .flatten()
                    .map(|s| format!("rclone exited with {s}"))
                    .unwrap_or_else(|| "rclone still running".to_string())
            } else {
                "no child handle".to_string()
            }
        };
        log::error!("rclone startup failed: {exit_info}\n--- rclone.log tail ---\n{log_tail}");
        return Err(anyhow!(
            "{e}\n{exit_info}\n--- rclone.log (last lines) ---\n{log_tail}"
        ));
    }
    log::info!("rclone daemon ready on {rc_addr}");

    let auth = RcloneRcAuth {
        url: format!("http://{rc_addr}"),
        user: rc_user,
        password: rc_password,
    };

    // Store in app state (replace any previous)
    app.manage(auth.clone());

    // Notify frontend
    app.emit("rclone:auth", &auth).ok();

    Ok(())
}

async fn wait_for_daemon_ready(port: u16, user: &str, password: &str) -> Result<()> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(2))
        .build()?;
    let url = format!("http://127.0.0.1:{port}/rc/noop");
    let max_attempts = 50; // 50 * 200ms = 10s
    for attempt in 0..max_attempts {
        tokio::time::sleep(Duration::from_millis(200)).await;
        let resp = client
            .post(&url)
            .basic_auth(user, Some(password))
            .json(&serde_json::json!({}))
            .send()
            .await;
        if matches!(&resp, Ok(r) if r.status().is_success()) {
            log::info!(
                "rclone daemon healthy after {}ms",
                (attempt + 1) * 200
            );
            return Ok(());
        }
    }
    Err(anyhow!("rclone daemon did not start within 10 seconds"))
}

/// Stop the rclone daemon. Tries graceful `core/quit`, then SIGKILL.
pub async fn stop_daemon(app: &AppHandle) -> Result<()> {
    // Try graceful shutdown first
    if let Some(auth) = app.try_state::<RcloneRcAuth>() {
        let _ = reqwest::Client::builder()
            .timeout(Duration::from_secs(1))
            .build()?
            .post(format!("{}/core/quit", auth.url))
            .basic_auth(&auth.user, Some(&auth.password))
            .json(&serde_json::json!({}))
            .send()
            .await;
    }

    // Take the child out of the mutex BEFORE any .await — parking_lot
    // guards are not Send and Tauri runs commands on a multi-threaded runtime.
    let child_opt = {
        let mut slot = process_slot().lock();
        slot.take()
    };

    if let Some(mut child) = child_opt {
        // Give it a brief moment to exit gracefully
        tokio::time::sleep(Duration::from_millis(300)).await;
        match child.try_wait() {
            Ok(Some(_)) => log::info!("rclone exited gracefully"),
            _ => {
                child.kill().ok();
                log::info!("rclone killed");
            }
        }
    }
    Ok(())
}



/// Read the last `n` lines of a file. Returns "(empty)" if missing/empty.
fn read_log_tail(path: &Path, n: usize) -> String {
    let raw = match std::fs::read_to_string(path) {
        Ok(s) if !s.is_empty() => s,
        _ => return "(empty)".to_string(),
    };
    let lines: Vec<&str> = raw.lines().collect();
    let start = lines.len().saturating_sub(n);
    lines[start..].join("\n")
}

/// Quick TCP probe: returns true if something is listening on `addr`.
async fn is_port_in_use(addr: &str) -> bool {
    tokio::time::timeout(
        Duration::from_millis(300),
        tokio::net::TcpStream::connect(addr),
    )
    .await
    .ok()
    .and_then(|r| r.ok())
    .is_some()
}

/// Best-effort: kill any `rclone` process (orphan from a prior dev session).
/// We bundle our own rclone, so killing all `rclone.exe` is acceptable in this
/// app — but wrap in a best-effort log; if it fails the next bind will too.
fn kill_orphan_rclone() {
    #[cfg(target_os = "windows")]
    {
        let mut cmd = std::process::Command::new("taskkill");
        cmd.args(["/F", "/IM", "rclone.exe"]);
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
        match cmd.output() {
            Ok(o) if o.status.success() => log::info!("killed orphan rclone.exe"),
            Ok(o) => log::debug!(
                "taskkill rclone.exe: {}",
                String::from_utf8_lossy(&o.stderr)
            ),
            Err(e) => log::warn!("taskkill failed: {e}"),
        }
    }
    #[cfg(unix)]
    {
        let _ = std::process::Command::new("pkill")
            .args(["-9", "rclone"])
            .output();
    }
}
