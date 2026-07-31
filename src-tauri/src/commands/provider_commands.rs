use crate::rclone::daemon::{get_rclone_binary_path, RcloneRcState};
use crate::rclone::rc_client::RcClient;
use serde_json::{json, Value};
use std::time::Duration;
use tauri::{AppHandle, Manager};

fn get_client(app: &AppHandle) -> Result<RcClient, String> {
    let auth = app
        .state::<RcloneRcState>()
        .get()
        .ok_or_else(|| "rclone daemon not running".to_string())?;
    Ok(RcClient::new(&auth.url, &auth.user, &auth.password))
}

async fn ensure_remote_available(client: &RcClient, remote_name: &str) -> Result<(), String> {
    if remote_name.trim().is_empty() {
        return Err("remote name cannot be empty".to_string());
    }
    let remotes = client.list_remotes().await.map_err(|e| e.to_string())?;
    if remotes.iter().any(|remote| remote == remote_name) {
        return Err(format!(
            "A cloud named `{remote_name}` already exists. Choose a different remote name."
        ));
    }
    Ok(())
}

/// Map first-class UI names to rclone's registered backend names/defaults.
fn normalize_key_provider(
    provider_type: &str,
    mut parameters: Value,
) -> Result<(String, Value), String> {
    let values = parameters
        .as_object_mut()
        .ok_or_else(|| "provider parameters must be an object".to_string())?;
    match provider_type {
        "r2" => {
            values.insert("provider".to_string(), json!("Cloudflare"));
            values
                .entry("region".to_string())
                .or_insert_with(|| json!("auto"));
            Ok(("s3".to_string(), parameters))
        }
        "googlecloudstorage" => Ok(("google cloud storage".to_string(), parameters)),
        _ => Ok((provider_type.to_string(), parameters)),
    }
}

#[tauri::command]
pub async fn list_providers(app: AppHandle) -> Result<Vec<String>, String> {
    get_client(&app)?
        .list_remotes()
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn remove_provider(app: AppHandle, remote_name: String) -> Result<bool, String> {
    get_client(&app)?
        .config_delete(&remote_name)
        .await
        .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn get_provider_config(app: AppHandle, remote_name: String) -> Result<Value, String> {
    get_client(&app)?
        .config_get(&remote_name)
        .await
        .map_err(|e| e.to_string())
}

/// Extract the token JSON emitted by `rclone authorize`.
fn parse_authorize_token(combined: &str) -> Option<String> {
    if let Some(start) = combined.find("--->") {
        let after = &combined[start + 4..];
        if let Some(end) = after.find("<---") {
            let candidate = after[..end].trim();
            if candidate.starts_with('{') && candidate.ends_with('}') {
                return Some(candidate.to_string());
            }
            if let (Some(json_start), Some(json_end)) = (after.find('{'), after.rfind('}')) {
                if json_start <= json_end {
                    return Some(after[json_start..=json_end].trim().to_string());
                }
            }
        }
    }
    let json_start = combined.find('{')?;
    let json_end = combined.rfind('}')?;
    (json_start <= json_end).then(|| combined[json_start..=json_end].trim().to_string())
}

#[tauri::command]
pub async fn add_provider_oauth(
    app: AppHandle,
    provider_type: String,
    remote_name: String,
) -> Result<Value, String> {
    let client = get_client(&app)?;
    ensure_remote_available(&client, &remote_name).await?;
    let binary = get_rclone_binary_path(&app).map_err(|e| e.to_string())?;

    let mut command = tokio::process::Command::new(binary);
    command
        .args(["authorize", &provider_type])
        .kill_on_drop(true);
    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }

    let output = tokio::time::timeout(Duration::from_secs(5 * 60), command.output())
        .await
        .map_err(|_| {
            "OAuth authorization timed out after 5 minutes. Close the browser window and try again."
                .to_string()
        })?
        .map_err(|e| format!("failed to start rclone authorize: {e}"))?;

    if !output.status.success() {
        return Err(format!(
            "OAuth authorization was not completed ({}). Close the browser window and try again.",
            output.status
        ));
    }

    let combined = format!(
        "{}\n{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    let token = parse_authorize_token(&combined)
        .ok_or_else(|| "rclone completed OAuth but returned no valid token".to_string())?;
    let parsed: Value = serde_json::from_str(&token)
        .map_err(|_| "rclone returned malformed OAuth token JSON".to_string())?;
    if !parsed.is_object() {
        return Err("rclone returned malformed OAuth token JSON".to_string());
    }

    let response = client
        .config_create(&remote_name, &provider_type, json!({ "token": token }))
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "success": true,
        "remote": remote_name,
        "response": response,
    }))
}

#[tauri::command]
pub async fn add_provider_keys(
    app: AppHandle,
    provider_type: String,
    remote_name: String,
    parameters: Value,
) -> Result<Value, String> {
    let client = get_client(&app)?;
    ensure_remote_available(&client, &remote_name).await?;
    let (backend, parameters) = normalize_key_provider(&provider_type, parameters)?;
    client
        .config_create(&remote_name, &backend, parameters)
        .await
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::{normalize_key_provider, parse_authorize_token};
    use serde_json::json;

    #[test]
    fn parses_authorize_output_variants() {
        let spaced = "Paste --->\n{\"access_token\":\"one\"}\n<--- End paste";
        let compact = "noise {\"access_token\":\"two\"} tail";
        assert_eq!(
            parse_authorize_token(spaced).as_deref(),
            Some("{\"access_token\":\"one\"}")
        );
        assert_eq!(
            parse_authorize_token(compact).as_deref(),
            Some("{\"access_token\":\"two\"}")
        );
    }

    #[test]
    fn maps_logical_r2_and_gcs_types() {
        let (r2_type, r2) =
            normalize_key_provider("r2", json!({ "endpoint": "example" })).expect("normalize r2");
        assert_eq!(r2_type, "s3");
        assert_eq!(r2["provider"], "Cloudflare");
        assert_eq!(r2["region"], "auto");

        let (gcs_type, _) =
            normalize_key_provider("googlecloudstorage", json!({})).expect("normalize gcs");
        assert_eq!(gcs_type, "google cloud storage");
    }
}
