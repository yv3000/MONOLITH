use anyhow::{anyhow, Result};
use serde_json::Value;
use std::time::Duration;

/// Thin async HTTP client around rclone's RC API on localhost:5572.
pub struct RcClient {
    base_url: String,
    user: String,
    password: String,
    client: reqwest::Client,
}

impl RcClient {
    pub fn new(base_url: &str, user: &str, password: &str) -> Self {
        Self {
            base_url: base_url.to_string(),
            user: user.to_string(),
            password: password.to_string(),
            client: reqwest::Client::builder()
                .timeout(Duration::from_secs(60))
                .build()
                .expect("build reqwest client"),
        }
    }

    /// POST a JSON body to `<base>/<endpoint>`. Returns parsed JSON.
    pub async fn call(&self, endpoint: &str, params: Value) -> Result<Value> {
        let url = format!("{}/{}", self.base_url, endpoint);
        let resp = self
            .client
            .post(&url)
            .basic_auth(&self.user, Some(&self.password))
            .json(&params)
            .send()
            .await
            .map_err(|e| anyhow!("RC API request failed: {e}"))?;

        let status = resp.status();
        let body: Value = resp
            .json()
            .await
            .map_err(|e| anyhow!("RC API JSON parse failed: {e}"))?;

        if !status.is_success() {
            let err = body
                .get("error")
                .and_then(|e| e.as_str())
                .unwrap_or("unknown error");
            return Err(anyhow!("RC API {} → {}", status, err));
        }
        Ok(body)
    }

    /// `config/listremotes` → vec of remote names (without trailing colon).
    /// Verified against rclone v1.74.1: `rc/listremotes` returns 404; the
    /// correct endpoint is `config/listremotes`.
    pub async fn list_remotes(&self) -> Result<Vec<String>> {
        let resp = self.call("config/listremotes", Value::Object(Default::default())).await?;
        let remotes = resp["remotes"]
            .as_array()
            .ok_or_else(|| anyhow!("invalid remotes response"))?
            .iter()
            .filter_map(|r| {
                r.as_str()
                    .map(|s| s.trim_end_matches(':').to_string())
            })
            .collect();
        Ok(remotes)
    }

    /// `operations/list`
    pub async fn list_files(&self, fs: &str, remote: &str, recursive: bool) -> Result<Value> {
        self.call(
            "operations/list",
            serde_json::json!({
                "fs": fs,
                "remote": remote,
                "opt": {
                    "recurse": recursive,
                    "showHash": false,
                    "filesOnly": false,
                    "dirsOnly": false,
                    "noModTime": false,
                }
            }),
        )
        .await
    }

    /// `operations/copyfile` with `_async: true` — returns jobid.
    pub async fn copy_file(
        &self,
        src_fs: &str,
        src_remote: &str,
        dst_fs: &str,
        dst_remote: &str,
    ) -> Result<i64> {
        let resp = self
            .call(
                "operations/copyfile",
                serde_json::json!({
                    "srcFs": src_fs,
                    "srcRemote": src_remote,
                    "dstFs": dst_fs,
                    "dstRemote": dst_remote,
                    "_async": true,
                }),
            )
            .await?;
        resp["jobid"]
            .as_i64()
            .ok_or_else(|| anyhow!("no jobid in copy response"))
    }

    /// `operations/movefile` with `_async: true` — returns jobid.
    pub async fn move_file(
        &self,
        src_fs: &str,
        src_remote: &str,
        dst_fs: &str,
        dst_remote: &str,
    ) -> Result<i64> {
        let resp = self
            .call(
                "operations/movefile",
                serde_json::json!({
                    "srcFs": src_fs,
                    "srcRemote": src_remote,
                    "dstFs": dst_fs,
                    "dstRemote": dst_remote,
                    "_async": true,
                }),
            )
            .await?;
        resp["jobid"]
            .as_i64()
            .ok_or_else(|| anyhow!("no jobid in move response"))
    }

    /// `operations/deletefile`
    pub async fn delete_file(&self, fs: &str, remote: &str) -> Result<()> {
        self.call(
            "operations/deletefile",
            serde_json::json!({"fs": fs, "remote": remote}),
        )
        .await?;
        Ok(())
    }

    /// `operations/purge` — recursive delete (folder)
    pub async fn purge(&self, fs: &str, remote: &str) -> Result<i64> {
        let resp = self
            .call(
                "operations/purge",
                serde_json::json!({"fs": fs, "remote": remote, "_async": true}),
            )
            .await?;
        Ok(resp["jobid"].as_i64().unwrap_or(0))
    }

    /// `operations/mkdir`
    pub async fn mkdir(&self, fs: &str, remote: &str) -> Result<()> {
        self.call(
            "operations/mkdir",
            serde_json::json!({"fs": fs, "remote": remote}),
        )
        .await?;
        Ok(())
    }

    /// `operations/about` — storage stats for a remote. (Storage stats are
    /// currently fetched frontend-side via the RC API; kept for client parity.)
    #[allow(dead_code)]
    pub async fn about(&self, fs: &str) -> Result<Value> {
        self.call("operations/about", serde_json::json!({"fs": fs})).await
    }

    /// `operations/stat` — get info for a single path.
    pub async fn stat(&self, fs: &str, remote: &str) -> Result<Value> {
        self.call(
            "operations/stat",
            serde_json::json!({"fs": fs, "remote": remote}),
        )
        .await
    }

    /// `job/status`
    pub async fn job_status(&self, job_id: i64) -> Result<Value> {
        self.call("job/status", serde_json::json!({"jobid": job_id})).await
    }

    /// `job/list`
    pub async fn job_list(&self) -> Result<Value> {
        self.call("job/list", Value::Object(Default::default())).await
    }

    /// `job/stop`
    pub async fn job_stop(&self, job_id: i64) -> Result<()> {
        self.call("job/stop", serde_json::json!({"jobid": job_id})).await?;
        Ok(())
    }

    /// `core/version` → version string.
    pub async fn version(&self) -> Result<String> {
        let resp = self.call("core/version", Value::Object(Default::default())).await?;
        Ok(resp["version"].as_str().unwrap_or("unknown").to_string())
    }

    /// `config/create` — add a new remote.
    pub async fn config_create(
        &self,
        name: &str,
        provider_type: &str,
        parameters: Value,
    ) -> Result<Value> {
        self.call(
            "config/create",
            serde_json::json!({
                "name": name,
                "type": provider_type,
                "parameters": parameters,
                "opt": { "nonInteractive": true },
            }),
        )
        .await
    }

    /// `config/delete` — remove a remote.
    pub async fn config_delete(&self, name: &str) -> Result<()> {
        self.call("config/delete", serde_json::json!({"name": name}))
            .await?;
        Ok(())
    }

    /// `config/get` — get a remote's config.
    pub async fn config_get(&self, name: &str) -> Result<Value> {
        self.call("config/get", serde_json::json!({"name": name})).await
    }

    /// `config/reload` — reload config from disk into the running daemon so new
    /// or deleted remotes take effect without a restart.
    pub async fn config_reload(&self) -> Result<()> {
        self.call("config/reload", Value::Object(Default::default()))
            .await?;
        Ok(())
    }
}
