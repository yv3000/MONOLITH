use anyhow::{anyhow, Result};
use once_cell::sync::OnceCell;
use parking_lot::Mutex;
use std::fs::OpenOptions;
use std::path::{Path, PathBuf};
use std::process::{Child, Stdio};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

/// RC API credentials generated fresh for each daemon process.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct RcloneRcAuth {
    pub url: String,
    pub user: String,
    pub password: String,
}

/// Mutable auth state so stop/start can replace credentials safely.
#[derive(Default)]
pub struct RcloneRcState(Mutex<Option<RcloneRcAuth>>);

impl RcloneRcState {
    pub fn get(&self) -> Option<RcloneRcAuth> {
        self.0.lock().clone()
    }

    fn set(&self, auth: RcloneRcAuth) {
        *self.0.lock() = Some(auth);
    }

    fn clear(&self) {
        self.0.lock().take();
    }
}

/// Serialize complete start/stop transitions so process and auth state stay paired.
static RCLONE_LIFECYCLE: OnceCell<tokio::sync::Mutex<()>> = OnceCell::new();

fn lifecycle_lock() -> &'static tokio::sync::Mutex<()> {
    RCLONE_LIFECYCLE.get_or_init(|| tokio::sync::Mutex::new(()))
}

/// Process handle for the spawned rclone daemon.
static RCLONE_PROCESS: OnceCell<Mutex<Option<Child>>> = OnceCell::new();

fn process_slot() -> &'static Mutex<Option<Child>> {
    RCLONE_PROCESS.get_or_init(|| Mutex::new(None))
}

/// Resolve the bundled rclone binary for the current platform.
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

    let resource_dir = app
        .path()
        .resource_dir()
        .map_err(|e| anyhow!("resource_dir error: {e}"))?;
    let bundled = resource_dir.join("binaries").join(binary_name);
    if bundled.exists() {
        ensure_executable(&bundled)?;
        return Ok(bundled);
    }

    if let Ok(manifest_dir) = std::env::var("CARGO_MANIFEST_DIR") {
        let dev = PathBuf::from(manifest_dir)
            .join("binaries")
            .join(binary_name);
        if dev.exists() {
            ensure_executable(&dev)?;
            return Ok(dev);
        }
    }

    if let Some(dev) = std::env::current_dir()
        .ok()
        .map(|cwd| cwd.join("src-tauri").join("binaries").join(binary_name))
    {
        if dev.exists() {
            ensure_executable(&dev)?;
            return Ok(dev);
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
        let mut permissions = std::fs::metadata(_path)?.permissions();
        if permissions.mode() & 0o111 == 0 {
            permissions.set_mode(0o755);
            std::fs::set_permissions(_path, permissions)?;
        }
    }
    Ok(())
}

/// Create or truncate an app-private file and repair legacy Unix permissions.
fn prepare_private_file(path: &Path, truncate: bool) -> Result<()> {
    let mut options = OpenOptions::new();
    options.create(true).write(true).truncate(truncate);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    options.open(path)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600))?;
    }
    Ok(())
}

/// Start `rclone rcd` on a random loopback port with fresh per-session auth.
pub async fn start_daemon(app: &AppHandle, config_path: &Path) -> Result<()> {
    let _lifecycle = lifecycle_lock().lock().await;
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
                    slot.take();
                }
            }
        }
    }
    app.state::<RcloneRcState>().clear();

    let port = {
        let listener = std::net::TcpListener::bind("127.0.0.1:0")
            .map_err(|e| anyhow!("failed to find a free port: {e}"))?;
        listener.local_addr()?.port()
    };
    let rc_addr = format!("127.0.0.1:{port}");
    log::info!("rclone will bind {rc_addr}");

    let binary = get_rclone_binary_path(app)?;
    log::info!("starting rclone daemon: {:?}", binary);

    let password = uuid::Uuid::new_v4().simple().to_string();
    let rc_password: String = password.chars().take(24).collect();
    let rc_user = "monolith".to_string();

    let parent = config_path
        .parent()
        .ok_or_else(|| anyhow!("config path has no parent dir"))?;
    std::fs::create_dir_all(parent)?;
    prepare_private_file(config_path, false)?;
    let log_path = parent.join("rclone.log");
    prepare_private_file(&log_path, true)?;

    let mut command = std::process::Command::new(&binary);
    command
        .args([
            "rcd",
            "--rc-addr",
            &rc_addr,
            "--rc-allow-origin",
            "*",
            "--rc-serve",
            "--config",
        ])
        .arg(config_path)
        .args(["--log-file"])
        .arg(&log_path)
        .args([
            "--log-level",
            "INFO",
            "--transfers",
            "4",
            "--checkers",
            "8",
            "--rc-job-expire-duration",
            "1h",
        ])
        // Keep the RC password out of process listings.
        .env("RCLONE_RC_USER", &rc_user)
        .env("RCLONE_RC_PASS", &rc_password)
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }

    let child = command
        .spawn()
        .map_err(|e| anyhow!("failed to spawn rclone: {e}"))?;
    *process_slot().lock() = Some(child);

    if let Err(error) = wait_for_daemon_ready(port, &rc_user, &rc_password).await {
        let log_tail = read_log_tail(&log_path, 30);
        let process_status = {
            let mut slot = process_slot().lock();
            match slot
                .as_mut()
                .and_then(|child| child.try_wait().ok())
                .flatten()
            {
                Some(status) => format!("rclone exited with {status}"),
                None => "rclone did not become ready".to_string(),
            }
        };
        terminate_process()?;
        app.state::<RcloneRcState>().clear();
        log::error!("rclone startup failed: {process_status}\n--- rclone.log tail ---\n{log_tail}");
        return Err(anyhow!(
            "{error}\n{process_status}\n--- rclone.log (last lines) ---\n{log_tail}"
        ));
    }

    let auth = RcloneRcAuth {
        url: format!("http://{rc_addr}"),
        user: rc_user,
        password: rc_password,
    };
    app.state::<RcloneRcState>().set(auth.clone());
    app.emit("rclone:auth", &auth).ok();
    log::info!("rclone daemon ready on {rc_addr}");
    Ok(())
}

async fn wait_for_daemon_ready(port: u16, user: &str, password: &str) -> Result<()> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(2))
        .build()?;
    let url = format!("http://127.0.0.1:{port}/rc/noopauth");
    match tokio::time::timeout(Duration::from_secs(10), async {
        let mut attempts = 0;
        loop {
            attempts += 1;
            tokio::time::sleep(Duration::from_millis(200)).await;
            let response = client
                .post(&url)
                .basic_auth(user, Some(password))
                .json(&serde_json::json!({}))
                .send()
                .await;
            if matches!(&response, Ok(value) if value.status().is_success()) {
                log::info!("rclone daemon healthy after {} attempt(s)", attempts);
                return;
            }
        }
    })
    .await
    {
        Ok(()) => Ok(()),
        Err(_) => Err(anyhow!("rclone daemon did not start within 10 seconds")),
    }
}

fn terminate_process() -> Result<()> {
    let child = process_slot().lock().take();
    if let Some(mut child) = child {
        if child.try_wait()?.is_none() {
            child.kill()?;
            child.wait()?;
        }
    }
    Ok(())
}

/// Stop the daemon gracefully, then kill and reap it if needed.
pub async fn stop_daemon(app: &AppHandle) -> Result<()> {
    let _lifecycle = lifecycle_lock().lock().await;
    if let Some(auth) = app.state::<RcloneRcState>().get() {
        let _ = reqwest::Client::builder()
            .timeout(Duration::from_secs(1))
            .build()?
            .post(format!("{}/core/quit", auth.url))
            .basic_auth(&auth.user, Some(&auth.password))
            .json(&serde_json::json!({}))
            .send()
            .await;
    }

    let child = process_slot().lock().take();
    if let Some(mut child) = child {
        tokio::time::sleep(Duration::from_millis(300)).await;
        if child.try_wait()?.is_none() {
            child.kill()?;
            child.wait()?;
            log::info!("rclone killed and reaped");
        } else {
            log::info!("rclone exited gracefully");
        }
    }
    app.state::<RcloneRcState>().clear();
    Ok(())
}

fn read_log_tail(path: &Path, lines: usize) -> String {
    let raw = match std::fs::read_to_string(path) {
        Ok(value) if !value.is_empty() => value,
        _ => return "(empty)".to_string(),
    };
    let values: Vec<&str> = raw.lines().collect();
    values[values.len().saturating_sub(lines)..].join("\n")
}
