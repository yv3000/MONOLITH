use crate::rclone::daemon::{get_rclone_binary_path, start_daemon, stop_daemon, RcloneRcAuth};
use crate::rclone::rc_client::RcClient;
use serde_json::json;
use tauri::{AppHandle, Manager};

#[tauri::command]
pub async fn start_rclone_daemon(app: AppHandle) -> Result<serde_json::Value, String> {
    let config_path = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("rclone.conf");
    start_daemon(&app, &config_path)
        .await
        .map_err(|e| e.to_string())?;
    let auth = app
        .try_state::<RcloneRcAuth>()
        .ok_or_else(|| "auth state not initialized".to_string())?;
    Ok(json!({
        "success": true,
        "url": auth.url,
        "user": auth.user,
        "password": auth.password,
    }))
}

#[tauri::command]
pub async fn stop_rclone_daemon(app: AppHandle) -> Result<bool, String> {
    stop_daemon(&app).await.map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn get_daemon_status(app: AppHandle) -> Result<serde_json::Value, String> {
    let auth = match app.try_state::<RcloneRcAuth>() {
        Some(a) => a,
        None => return Ok(json!({"running": false})),
    };
    let client = RcClient::new(&auth.url, &auth.user, &auth.password);
    match client.version().await {
        Ok(version) => Ok(json!({
            "running": true,
            "version": version,
            "url": auth.url,
        })),
        Err(_) => Ok(json!({"running": false})),
    }
}

#[tauri::command]
pub async fn get_rclone_version(app: AppHandle) -> Result<String, String> {
    let binary = get_rclone_binary_path(&app).map_err(|e| e.to_string())?;
    let output = tokio::process::Command::new(binary)
        .arg("version")
        .output()
        .await
        .map_err(|e| e.to_string())?;
    let s = String::from_utf8_lossy(&output.stdout);
    Ok(s.lines().next().unwrap_or("unknown").to_string())
}

/// Frontend uses this on first mount to retrieve the RC API auth (in case the
/// `rclone:auth` event fired before the listener was attached).
#[tauri::command]
pub fn get_rclone_auth(app: AppHandle) -> Result<Option<RcloneRcAuth>, String> {
    Ok(app.try_state::<RcloneRcAuth>().map(|a| a.inner().clone()))
}
