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

/// Extract the token JSON from `rclone authorize` stdout. rclone prints:
///
/// ```text
/// Paste the following into your remote machine --->
/// {"access_token":"...","refresh_token":"...","expiry":"..."}
/// <--- End paste
/// ```
fn parse_authorize_token(stdout: &str) -> Option<String> {
    let start = stdout.find("--->")?;
    let after = &stdout[start + 4..];
    let end = after.find("<---")?;
    Some(after[..end].trim().to_string())
}

/// Add an OAuth-based provider (Google Drive, Dropbox, OneDrive, Box, pCloud).
///
/// Flow:
/// 1. Spawn `rclone authorize <type>` — opens system browser, runs callback
///    server on `127.0.0.1:53682`, prints the resulting token JSON to stdout.
/// 2. Parse the token from stdout.
/// 3. Register the remote in the running daemon via the RC `config/create`
///    endpoint with `{type, token}`. Daemon picks up the remote immediately
///    and persists it to `rclone.conf`.
#[tauri::command]
pub async fn add_provider_oauth(
    app: AppHandle,
    provider_type: String,
    remote_name: String,
) -> Result<Value, String> {
    let binary = get_rclone_binary_path(&app).map_err(|e| e.to_string())?;

    let mut cmd = tokio::process::Command::new(&binary);
    cmd.args(["authorize", &provider_type]);

    // Hide the helper console window on Windows.
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("failed to spawn rclone authorize: {e}"))?;

    if !output.status.success() {
        let err = String::from_utf8_lossy(&output.stderr).to_string();
        return Err(format!("rclone authorize failed: {err}"));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let token = parse_authorize_token(&stdout).ok_or_else(|| {
        format!(
            "could not parse OAuth token from rclone output. Raw output:\n{stdout}"
        )
    })?;

    // Register remote in the running daemon (also persists to rclone.conf).
    let client = get_client(&app)?;
    let resp = client
        .config_create(&remote_name, &provider_type, json!({ "token": token }))
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "success": true,
        "remote": remote_name,
        "response": resp,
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
