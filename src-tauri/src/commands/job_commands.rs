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
pub async fn get_job_status(app: AppHandle, job_id: i64) -> Result<Value, String> {
    let client = get_client(&app)?;
    client.job_status(job_id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn list_jobs(app: AppHandle) -> Result<Value, String> {
    let client = get_client(&app)?;
    client.job_list().await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn stop_job(app: AppHandle, job_id: i64) -> Result<bool, String> {
    let client = get_client(&app)?;
    client.job_stop(job_id).await.map_err(|e| e.to_string())?;
    Ok(true)
}
