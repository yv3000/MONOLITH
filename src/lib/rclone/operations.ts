import rcloneClient from "./client";
import type {
  AboutResponse,
  ListResponse,
  RcloneFile,
  RcloneJobStatus,
} from "./types";

/** Append `:` to a remote name if missing. */
const fsName = (fs: string): string => (fs.endsWith(":") ? fs : `${fs}:`);

/** List files/dirs at `path` inside remote. */
export async function listFiles(
  fs: string,
  remote = "",
): Promise<RcloneFile[]> {
  const resp = await rcloneClient.call<ListResponse>("operations/list", {
    fs: fsName(fs),
    remote,
    opt: {
      recurse: false,
      showHash: false,
      filesOnly: false,
      dirsOnly: false,
      noModTime: false,
    },
  });
  return resp.list ?? [];
}

/** Recursive list with optional name filter (post-filtered client-side). */
export async function searchFiles(
  fs: string,
  query: string,
): Promise<RcloneFile[]> {
  const resp = await rcloneClient.call<ListResponse>("operations/list", {
    fs: fsName(fs),
    remote: "",
    opt: { recurse: true, filesOnly: true },
  });
  const q = query.toLowerCase();
  return (resp.list ?? []).filter((f) => f.Name.toLowerCase().includes(q));
}

/** Copy file (async — returns jobid). */
export async function copyFile(
  srcFs: string,
  srcRemote: string,
  dstFs: string,
  dstRemote: string,
): Promise<number> {
  const resp = await rcloneClient.call<{ jobid: number }>(
    "operations/copyfile",
    {
      srcFs: fsName(srcFs),
      srcRemote,
      dstFs: fsName(dstFs),
      dstRemote,
      _async: true,
    },
  );
  return resp.jobid;
}

/** Move file (async — returns jobid). */
export async function moveFile(
  srcFs: string,
  srcRemote: string,
  dstFs: string,
  dstRemote: string,
): Promise<number> {
  const resp = await rcloneClient.call<{ jobid: number }>(
    "operations/movefile",
    {
      srcFs: fsName(srcFs),
      srcRemote,
      dstFs: fsName(dstFs),
      dstRemote,
      _async: true,
    },
  );
  return resp.jobid;
}

/** Delete a single file. */
export async function deleteFile(fs: string, remote: string): Promise<void> {
  await rcloneClient.call("operations/deletefile", {
    fs: fsName(fs),
    remote,
  });
}

/** Recursive delete of folder. */
export async function purgeDir(fs: string, remote: string): Promise<number> {
  const resp = await rcloneClient.call<{ jobid?: number }>("operations/purge", {
    fs: fsName(fs),
    remote,
    _async: true,
  });
  return resp.jobid ?? 0;
}

/** Make a new folder. */
export async function createFolder(fs: string, remote: string): Promise<void> {
  await rcloneClient.call("operations/mkdir", {
    fs: fsName(fs),
    remote,
  });
}

/** Get storage stats for a remote. */
export async function getAbout(fs: string): Promise<AboutResponse> {
  return rcloneClient.call<AboutResponse>("operations/about", {
    fs: fsName(fs),
  });
}

/** Get info for a single file/dir. */
export async function getStat(
  fs: string,
  remote: string,
): Promise<{ item: RcloneFile | null }> {
  return rcloneClient.call<{ item: RcloneFile | null }>("operations/stat", {
    fs: fsName(fs),
    remote,
  });
}

/** List all configured remotes (without trailing `:`). */
export async function listRemotes(): Promise<string[]> {
  const resp = await rcloneClient.call<{ remotes: string[] }>(
    "config/listremotes",
  );
  return (resp.remotes ?? []).map((r) => r.replace(/:$/, ""));
}

/** Get a remote's raw config (includes the backend `type`) via config/get. */
export async function getRemoteConfig(
  name: string,
): Promise<Record<string, string>> {
  return rcloneClient.call<Record<string, string>>("config/get", { name });
}

/** Get job status by jobid. */
export async function getJobStatus(jobId: number): Promise<RcloneJobStatus> {
  return rcloneClient.call<RcloneJobStatus>("job/status", { jobid: jobId });
}

/** List all known jobs (running + recently completed). */
export async function listJobs(): Promise<{ jobids: number[] }> {
  return rcloneClient.call<{ jobids: number[] }>("job/list");
}

/** Stop a running job. */
export async function stopJob(jobId: number): Promise<void> {
  await rcloneClient.call("job/stop", { jobid: jobId });
}

/** Get rclone version. */
export async function getVersion(): Promise<string> {
  const r = await rcloneClient.call<{ version: string }>("core/version");
  return r.version;
}
