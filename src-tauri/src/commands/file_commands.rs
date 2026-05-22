use crate::rclone::daemon::RcloneRcAuth;
use crate::rclone::rc_client::RcClient;
use serde_json::Value;
use tauri::{AppHandle, Manager};

fn get_client(app: &AppHandle) -> Result<RcClient, String> {
    let auth = app
        .try_state::<RcloneRcAuth>()
        .ok_or_else(|| "rclone daemon not running".to_string())?;
    Ok(RcClient::new(&auth.url, &auth.user, &auth.password))
}

#[tauri::command]
pub async fn list_files(
    app: AppHandle,
    fs: String,
    remote: String,
) -> Result<Value, String> {
    let client = get_client(&app)?;
    client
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
    let client = get_client(&app)?;
    client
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
    let client = get_client(&app)?;
    client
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
        client.purge(&fs, &remote).await.map_err(|e| e.to_string())?;
    } else {
        client
            .delete_file(&fs, &remote)
            .await
            .map_err(|e| e.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
pub async fn create_folder(
    app: AppHandle,
    fs: String,
    remote: String,
) -> Result<bool, String> {
    let client = get_client(&app)?;
    client
        .mkdir(&fs, &remote)
        .await
        .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn get_file_info(
    app: AppHandle,
    fs: String,
    remote: String,
) -> Result<Value, String> {
    let client = get_client(&app)?;
    client.stat(&fs, &remote).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn rename_file(
    app: AppHandle,
    fs: String,
    src_remote: String,
    dst_remote: String,
) -> Result<i64, String> {
    // rename = movefile within same remote
    let client = get_client(&app)?;
    client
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
    let client = get_client(&app)?;
    let p = std::path::Path::new(&local_path);
    let parent = p
        .parent()
        .and_then(|x| x.to_str())
        .unwrap_or(".")
        .to_string();
    let filename = p
        .file_name()
        .and_then(|x| x.to_str())
        .ok_or_else(|| "invalid local path".to_string())?
        .to_string();

    let dst_full = if dst_remote.is_empty() {
        filename.clone()
    } else {
        format!("{}/{}", dst_remote.trim_end_matches('/'), filename)
    };

    client
        .copy_file(
            &format!("local:{}", parent),
            &filename,
            &dst_fs,
            &dst_full,
        )
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn download_file(
    app: AppHandle,
    src_fs: String,
    src_remote: String,
    local_dir: String,
) -> Result<i64, String> {
    let client = get_client(&app)?;
    let filename = std::path::Path::new(&src_remote)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file")
        .to_string();
    client
        .copy_file(
            &src_fs,
            &src_remote,
            &format!("local:{}", local_dir),
            &filename,
        )
        .await
        .map_err(|e| e.to_string())
}
