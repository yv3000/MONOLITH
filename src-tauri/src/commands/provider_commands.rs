use crate::rclone::config::rclone_conf_path;
use crate::rclone::daemon::{get_rclone_binary_path, RcloneRcAuth};
use crate::rclone::rc_client::RcClient;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

fn get_client(app: &AppHandle) -> Result<RcClient, String> {
    let auth = app
        .try_state::<RcloneRcAuth>()
        .ok_or_else(|| "rclone daemon not running".to_string())?;
    Ok(RcClient::new(&auth.user, &auth.password))
}

#[tauri::command]
pub async fn list_providers(app: AppHandle) -> Result<Vec<String>, String> {
    let client = get_client(&app)?;
    client.list_remotes().await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_provider(
    app: AppHandle,
    remote_name: String,
) -> Result<bool, String> {
    let client = get_client(&app)?;
    client
        .config_delete(&remote_name)
        .await
        .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn get_provider_config(
    app: AppHandle,
    remote_name: String,
) -> Result<Value, String> {
    let client = get_client(&app)?;
    client
        .config_get(&remote_name)
        .await
        .map_err(|e| e.to_string())
}

/// Add an OAuth-based provider (Google Drive, Dropbox, OneDrive, Box, pCloud).
///
/// rclone handles the full OAuth flow: it opens the system browser, runs a
/// local callback server on `localhost:53682`, captures the token, and writes
/// it to `rclone.conf`. We then `config/reload` so the running daemon sees it.
#[tauri::command]
pub async fn add_provider_oauth(
    app: AppHandle,
    provider_type: String,
    remote_name: String,
) -> Result<Value, String> {
    let config_path = rclone_conf_path(&app).map_err(|e| e.to_string())?;
    let binary = get_rclone_binary_path(&app).map_err(|e| e.to_string())?;

    // Spawn rclone config create — opens browser for OAuth.
    // Caller ensures provider_type is alphanumeric (sanitized in frontend).
    let output = tokio::process::Command::new(&binary)
        .args([
            "config",
            "create",
            &remote_name,
            &provider_type,
            "--config",
            config_path.to_str().unwrap_or(""),
            "--non-interactive",
            "--all",
        ])
        .output()
        .await
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    // Reload config in running daemon
    let client = get_client(&app)?;
    client.config_reload().await.map_err(|e| e.to_string())?;

    Ok(json!({
        "success": true,
        "remote": remote_name,
        "stdout": String::from_utf8_lossy(&output.stdout).to_string(),
    }))
}

/// Add a key-based provider (S3, B2, R2, FTP, SFTP, WebDAV, etc.).
///
/// `parameters` is a JSON object with provider-specific fields (e.g.
/// `{"access_key_id":"...","secret_access_key":"...","region":"us-east-1"}`).
#[tauri::command]
pub async fn add_provider_keys(
    app: AppHandle,
    provider_type: String,
    remote_name: String,
    parameters: Value,
) -> Result<Value, String> {
    let client = get_client(&app)?;
    let resp = client
        .config_create(&remote_name, &provider_type, parameters)
        .await
        .map_err(|e| e.to_string())?;
    Ok(resp)
}
