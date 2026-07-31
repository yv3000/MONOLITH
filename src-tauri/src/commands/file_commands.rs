use crate::rclone::daemon::RcloneRcState;
use crate::rclone::rc_client::RcClient;
use serde_json::Value;
use std::path::Path;
use tauri::{AppHandle, Manager};

fn get_client(app: &AppHandle) -> Result<RcClient, String> {
    let auth = app
        .state::<RcloneRcState>()
        .get()
        .ok_or_else(|| "rclone daemon not running".to_string())?;
    Ok(RcClient::new(&auth.url, &auth.user, &auth.password))
}

fn ensure_remote_fs(name: &str) -> String {
    if name.ends_with(':') {
        name.to_string()
    } else {
        format!("{name}:")
    }
}

fn normalize_local_fs(path: &str) -> String {
    #[cfg(target_os = "windows")]
    {
        path.replace('\\', "/")
    }
    #[cfg(not(target_os = "windows"))]
    {
        path.to_string()
    }
}

/// Split a full native file path into rclone's local fs root and file name.
fn local_file_parts(path: &str) -> Result<(String, String), String> {
    let path = Path::new(path);
    let filename = path
        .file_name()
        .and_then(|value| value.to_str())
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "invalid local file path".to_string())?
        .to_string();
    let parent = path
        .parent()
        .and_then(|value| value.to_str())
        .filter(|value| !value.is_empty())
        .unwrap_or(".");
    Ok((normalize_local_fs(parent), filename))
}

#[tauri::command]
pub async fn list_files(app: AppHandle, fs: String, remote: String) -> Result<Value, String> {
    get_client(&app)?
        .list_files(&fs, &remote, false)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn copy_file(
    app: AppHandle,
    src_fs: String,
    src_remote: String,
    dst_fs: String,
    dst_remote: String,
) -> Result<i64, String> {
    get_client(&app)?
        .copy_file(&src_fs, &src_remote, &dst_fs, &dst_remote)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn move_file(
    app: AppHandle,
    src_fs: String,
    src_remote: String,
    dst_fs: String,
    dst_remote: String,
) -> Result<i64, String> {
    get_client(&app)?
        .move_file(&src_fs, &src_remote, &dst_fs, &dst_remote)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_file(
    app: AppHandle,
    fs: String,
    remote: String,
    is_dir: Option<bool>,
) -> Result<bool, String> {
    let client = get_client(&app)?;
    if is_dir.unwrap_or(false) {
        client
            .purge(&fs, &remote)
            .await
            .map_err(|e| e.to_string())?;
    } else {
        client
            .delete_file(&fs, &remote)
            .await
            .map_err(|e| e.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
pub async fn create_folder(app: AppHandle, fs: String, remote: String) -> Result<bool, String> {
    get_client(&app)?
        .mkdir(&fs, &remote)
        .await
        .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn get_file_info(app: AppHandle, fs: String, remote: String) -> Result<Value, String> {
    get_client(&app)?
        .stat(&fs, &remote)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn rename_file(
    app: AppHandle,
    fs: String,
    src_remote: String,
    dst_remote: String,
) -> Result<i64, String> {
    get_client(&app)?
        .move_file(&fs, &src_remote, &fs, &dst_remote)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn upload_file(
    app: AppHandle,
    local_path: String,
    dst_fs: String,
    dst_remote: String,
) -> Result<i64, String> {
    let (parent, filename) = local_file_parts(&local_path)?;
    let destination = if dst_remote.is_empty() {
        filename.clone()
    } else {
        format!("{}/{}", dst_remote.trim_end_matches('/'), filename)
    };
    get_client(&app)?
        .copy_file(&parent, &filename, &ensure_remote_fs(&dst_fs), &destination)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn download_file(
    app: AppHandle,
    src_fs: String,
    src_remote: String,
    local_path: String,
) -> Result<i64, String> {
    let (local_fs, filename) = local_file_parts(&local_path)?;
    get_client(&app)?
        .copy_file(
            &ensure_remote_fs(&src_fs),
            &src_remote,
            &local_fs,
            &filename,
        )
        .await
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::local_file_parts;

    #[cfg(target_os = "windows")]
    #[test]
    fn splits_windows_root_space_and_deep_paths() {
        assert_eq!(
            local_file_parts(r"C:\file.txt").expect("root path"),
            ("C:/".to_string(), "file.txt".to_string())
        );
        assert_eq!(
            local_file_parts(r"C:\path with spaces\deep\file.txt").expect("deep path"),
            (
                "C:/path with spaces/deep".to_string(),
                "file.txt".to_string()
            )
        );
    }

    #[cfg(not(target_os = "windows"))]
    #[test]
    fn preserves_unix_root_and_literal_backslashes() {
        assert_eq!(
            local_file_parts("/file.txt").expect("root path"),
            ("/".to_string(), "file.txt".to_string())
        );
        assert_eq!(
            local_file_parts("/tmp/a\\b.txt").expect("backslash path"),
            ("/tmp".to_string(), "a\\b.txt".to_string())
        );
    }
}
