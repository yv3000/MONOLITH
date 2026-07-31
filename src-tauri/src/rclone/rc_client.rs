use anyhow::{anyhow, Result};
use serde_json::Value;
use std::time::Duration;

/// Thin async HTTP client around the per-session rclone RC endpoint.
pub struct RcClient {
    base_url: String,
    user: String,
    password: String,
    client: reqwest::Client,
}

/// A successful config/create has no continuation state (or an empty one).
fn config_creation_complete(response: &Value) -> bool {
    match response.get("State").or_else(|| response.get("state")) {
        None | Some(Value::Null) => true,
        Some(Value::String(state)) => state.trim().is_empty(),
        Some(_) => false,
    }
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

    /// POST a JSON body to `<base>/<endpoint>` and return parsed JSON.
    pub async fn call(&self, endpoint: &str, params: Value) -> Result<Value> {
        let response = self
            .client
            .post(format!("{}/{}", self.base_url, endpoint))
            .basic_auth(&self.user, Some(&self.password))
            .json(&params)
            .send()
            .await
            .map_err(|e| anyhow!("RC API request failed: {e}"))?;

        let status = response.status();
        let body: Value = response
            .json()
            .await
            .map_err(|e| anyhow!("RC API JSON parse failed: {e}"))?;
        if !status.is_success() {
            let error = body
                .get("error")
                .and_then(Value::as_str)
                .unwrap_or("unknown error");
            return Err(anyhow!("RC API {status} → {error}"));
        }
        Ok(body)
    }

    pub async fn list_remotes(&self) -> Result<Vec<String>> {
        let response = self
            .call("config/listremotes", Value::Object(Default::default()))
            .await?;
        Ok(response["remotes"]
            .as_array()
            .ok_or_else(|| anyhow!("invalid remotes response"))?
            .iter()
            .filter_map(|remote| {
                remote
                    .as_str()
                    .map(|value| value.trim_end_matches(':').to_string())
            })
            .collect())
    }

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

    pub async fn copy_file(
        &self,
        src_fs: &str,
        src_remote: &str,
        dst_fs: &str,
        dst_remote: &str,
    ) -> Result<i64> {
        let response = self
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
        response["jobid"]
            .as_i64()
            .ok_or_else(|| anyhow!("no jobid in copy response"))
    }

    pub async fn move_file(
        &self,
        src_fs: &str,
        src_remote: &str,
        dst_fs: &str,
        dst_remote: &str,
    ) -> Result<i64> {
        let response = self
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
        response["jobid"]
            .as_i64()
            .ok_or_else(|| anyhow!("no jobid in move response"))
    }

    pub async fn delete_file(&self, fs: &str, remote: &str) -> Result<()> {
        self.call(
            "operations/deletefile",
            serde_json::json!({ "fs": fs, "remote": remote }),
        )
        .await?;
        Ok(())
    }

    pub async fn purge(&self, fs: &str, remote: &str) -> Result<i64> {
        let response = self
            .call(
                "operations/purge",
                serde_json::json!({ "fs": fs, "remote": remote, "_async": true }),
            )
            .await?;
        response["jobid"]
            .as_i64()
            .ok_or_else(|| anyhow!("no jobid in purge response"))
    }

    pub async fn mkdir(&self, fs: &str, remote: &str) -> Result<()> {
        self.call(
            "operations/mkdir",
            serde_json::json!({ "fs": fs, "remote": remote }),
        )
        .await?;
        Ok(())
    }

    #[allow(dead_code)]
    pub async fn about(&self, fs: &str) -> Result<Value> {
        self.call("operations/about", serde_json::json!({ "fs": fs }))
            .await
    }

    pub async fn stat(&self, fs: &str, remote: &str) -> Result<Value> {
        self.call(
            "operations/stat",
            serde_json::json!({ "fs": fs, "remote": remote }),
        )
        .await
    }

    pub async fn job_status(&self, job_id: i64) -> Result<Value> {
        self.call("job/status", serde_json::json!({ "jobid": job_id }))
            .await
    }

    pub async fn job_list(&self) -> Result<Value> {
        self.call("job/list", Value::Object(Default::default()))
            .await
    }

    pub async fn job_stop(&self, job_id: i64) -> Result<()> {
        self.call("job/stop", serde_json::json!({ "jobid": job_id }))
            .await?;
        Ok(())
    }

    pub async fn version(&self) -> Result<String> {
        let response = self
            .call("core/version", Value::Object(Default::default()))
            .await?;
        Ok(response["version"]
            .as_str()
            .unwrap_or("unknown")
            .to_string())
    }

    pub async fn config_create(
        &self,
        name: &str,
        provider_type: &str,
        parameters: Value,
    ) -> Result<Value> {
        let response = self
            .call(
                "config/create",
                serde_json::json!({
                    "name": name,
                    "type": provider_type,
                    "parameters": parameters,
                    "opt": {
                        "obscure": true,
                    },
                }),
            )
            .await?;

        if config_creation_complete(&response) {
            return Ok(response);
        }

        if let Err(error) = self.config_delete(name).await {
            return Err(anyhow!(
                "rclone requires additional configuration, and MONOLITH could not remove the incomplete remote `{name}`: {error}. Remove it before retrying."
            ));
        }
        Err(anyhow!(
            "rclone requires additional configuration for this provider. MONOLITH removed the incomplete remote; configure it with the rclone CLI, then restart MONOLITH."
        ))
    }

    pub async fn config_delete(&self, name: &str) -> Result<()> {
        self.call("config/delete", serde_json::json!({ "name": name }))
            .await?;
        Ok(())
    }

    pub async fn config_get(&self, name: &str) -> Result<Value> {
        self.call("config/get", serde_json::json!({ "name": name }))
            .await
    }
}

#[cfg(test)]
mod tests {
    use super::config_creation_complete;
    use serde_json::json;

    #[test]
    fn validates_config_creation_state() {
        assert!(config_creation_complete(&json!({})));
        assert!(config_creation_complete(&json!({ "State": "" })));
        assert!(config_creation_complete(&json!({ "state": "  " })));
        assert!(!config_creation_complete(
            &json!({ "State": "choose-drive" })
        ));
        assert!(!config_creation_complete(&json!({ "State": 42 })));
    }
}
