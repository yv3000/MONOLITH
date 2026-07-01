use crate::rclone::daemon::{get_rclone_binary_path, RcloneRcAuth};
use crate::rclone::rc_client::RcClient;
use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

fn get_client(app: &AppHandle) -> Result<RcClient, String> {
    let auth = app
        .try_state::<RcloneRcAuth>()
        .ok_or_else(|| "rclone daemon not running".to_string())?;
    Ok(RcClient::new(&auth.url, &auth.user, &auth.password))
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

    // Reload config so the running daemon drops the remote from its in-memory
    // view immediately (otherwise it lingers in config/listremotes until restart).
    let _ = client.config_reload().await;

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

/// Extract the token JSON emitted by `rclone authorize`. rclone prints a block
/// like:
///
/// ```text
/// Paste the following into your remote machine --->
/// {"access_token":"...","refresh_token":"...","expiry":"..."}
/// <---End paste
/// ```
///
/// The wording around the arrows changed across versions (`<--- End paste` vs
/// `<---End paste`) and newer versions print to STDERR, so callers must pass
/// combined stdout+stderr. We first try to slice between the `--->`/`<---`
/// arrows, then fall back to grabbing the outermost `{...}` JSON object.
fn parse_authorize_token(combined: &str) -> Option<String> {
    if let Some(start) = combined.find("--->") {
        let after = &combined[start + 4..];
        if let Some(end) = after.find("<---") {
            let candidate = after[..end].trim();
            if candidate.starts_with('{') && candidate.ends_with('}') {
                return Some(candidate.to_string());
            }
            // Arrows present but the slice wasn't clean JSON — scan the
            // post-arrow region for the outermost brace pair.
            if let (Some(js), Some(je)) = (after.find('{'), after.rfind('}')) {
                if js <= je {
                    return Some(after[js..=je].trim().to_string());
                }
            }
        }
    }
    // No arrows at all — grab the outermost JSON object anywhere in the output.
    let js = combined.find('{')?;
    let je = combined.rfind('}')?;
    if js <= je {
        Some(combined[js..=je].trim().to_string())
    } else {
        None
    }
}

/// Add an OAuth-based provider (Google Drive, Dropbox, OneDrive, Box, pCloud).
///
/// Flow:
/// 1. Spawn `rclone authorize <type>` — opens the system browser, runs a local
///    callback server, and prints the resulting token JSON (stdout *or* stderr
///    depending on the rclone version).
/// 2. Parse the token from combined stdout+stderr.
/// 3. Register the remote via `config/create` with `{type, token}`, then
///    `config/reload` so the daemon serves it immediately.
#[tauri::command]
pub async fn add_provider_oauth(
    app: AppHandle,
    provider_type: String,
    remote_name: String,
) -> Result<Value, String> {
    let binary = get_rclone_binary_path(&app).map_err(|e| e.to_string())?;

    let mut cmd = tokio::process::Command::new(&binary);
    cmd.args(["authorize", &provider_type]);

    // Hide the helper console window on Windows. (tokio's Command exposes
    // `creation_flags` directly, so no trait import is needed here.)
    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("failed to spawn rclone authorize: {e}"))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    let combined = format!("{stdout}\n{stderr}");

    if !output.status.success() {
        return Err(format!(
            "rclone authorize failed ({}).\nstdout:\n{stdout}\nstderr:\n{stderr}",
            output.status
        ));
    }

    let token = parse_authorize_token(&combined).ok_or_else(|| {
        format!(
            "could not parse OAuth token from rclone output.\nstdout:\n{stdout}\nstderr:\n{stderr}"
        )
    })?;

    // Register remote in the running daemon (also persists to rclone.conf).
    let client = get_client(&app)?;
    let resp = client
        .config_create(&remote_name, &provider_type, json!({ "token": token }))
        .await
        .map_err(|e| e.to_string())?;

    // Hot-reload so the daemon serves the new remote without a restart.
    let _ = client.config_reload().await;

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

    // Hot-reload so the running daemon serves the new remote immediately
    // without requiring an app restart (same as add_provider_oauth).
    let _ = client.config_reload().await;

    Ok(resp)
}
