use tauri::{Emitter, Manager};

mod commands;
mod rclone;

pub fn run() {
    // Initialize logger (env_logger respects RUST_LOG=info,debug,trace)
    let _ = env_logger::Builder::from_env(
        env_logger::Env::default().default_filter_or("info"),
    )
    .try_init();

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_os::init());

    // Updater plugin disabled — needs `plugins.updater` config in tauri.conf.json
    // (endpoints + pubkey) before it can initialize. Re-enable when releases
    // are published with `npm run tauri signer generate` keys + endpoint URL.

    builder
        .invoke_handler(tauri::generate_handler![
            commands::daemon_commands::start_rclone_daemon,
            commands::daemon_commands::stop_rclone_daemon,
            commands::daemon_commands::get_daemon_status,
            commands::daemon_commands::get_rclone_version,
            commands::daemon_commands::get_rclone_auth,
            commands::provider_commands::list_providers,
            commands::provider_commands::add_provider_oauth,
            commands::provider_commands::add_provider_keys,
            commands::provider_commands::remove_provider,
            commands::provider_commands::get_provider_config,
            commands::file_commands::list_files,
            commands::file_commands::copy_file,
            commands::file_commands::move_file,
            commands::file_commands::delete_file,
            commands::file_commands::create_folder,
            commands::file_commands::rename_file,
            commands::file_commands::get_file_info,
            commands::file_commands::upload_file,
            commands::file_commands::download_file,
            commands::job_commands::get_job_status,
            commands::job_commands::list_jobs,
            commands::job_commands::stop_job,
            commands::settings_commands::get_settings,
            commands::settings_commands::save_settings,
        ])
        .setup(|app| {
            // Ensure app data dir exists for rclone.conf
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            std::fs::create_dir_all(&app_data_dir)
                .expect("failed to create app data dir");

            // Auto-start rclone daemon on launch
            let app_handle = app.handle().clone();
            let config_path = app_data_dir.join("rclone.conf");
            tauri::async_runtime::spawn(async move {
                match rclone::daemon::start_daemon(&app_handle, &config_path).await {
                    Ok(()) => {
                        log::info!("rclone daemon ready");
                        let _ = app_handle.emit("rclone:daemon-ready", ());
                    }
                    Err(e) => {
                        log::error!("rclone daemon failed to start: {e:#}");
                        let _ = app_handle.emit("rclone:daemon-error", e.to_string());
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                // Spawn (not block_on): this handler can run on a Tokio runtime
                // worker thread, and block_on there deadlocks the multi-threaded
                // runtime. The daemon is stopped best-effort; the OS reaps the
                // child even if the window finishes closing first.
                let app = window.app_handle().clone();
                tauri::async_runtime::spawn(async move {
                    let _ = rclone::daemon::stop_daemon(&app).await;
                });
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
