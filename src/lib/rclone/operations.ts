import rcloneClient from "./client";
import type {
  AboutResponse,
  ListResponse,
  RcloneFile,
  RcloneJobStatus,
  RcloneStats,
} from "./types";

const fsName = (fs: string): string => (fs.endsWith(":") ? fs : `${fs}:`);
const fsPath = (fs: string, path: string): string =>
  `${fsName(fs)}${path.replace(/^\/+/, "")}`;

export async function listFiles(
  fs: string,
  remote = "",
  signal?: AbortSignal,
): Promise<RcloneFile[]> {
  const response = await rcloneClient.call<ListResponse>(
    "operations/list",
    {
      fs: fsName(fs),
      remote,
      opt: {
        recurse: false,
        showHash: false,
        filesOnly: false,
        dirsOnly: false,
        noModTime: false,
      },
    },
    signal,
  );
  return response.list ?? [];
}

export async function searchFiles(
  fs: string,
  query: string,
  signal?: AbortSignal,
): Promise<RcloneFile[]> {
  const response = await rcloneClient.call<ListResponse>(
    "operations/list",
    {
      fs: fsName(fs),
      remote: "",
      opt: { recurse: true, filesOnly: true },
    },
    signal,
  );
  const normalized = query.toLowerCase();
  return (response.list ?? []).filter((file) =>
    file.Name.toLowerCase().includes(normalized),
  );
}

export async function copyFile(
  srcFs: string,
  srcRemote: string,
  dstFs: string,
  dstRemote: string,
): Promise<number> {
  const response = await rcloneClient.call<{ jobid: number }>(
    "operations/copyfile",
    {
      srcFs: fsName(srcFs),
      srcRemote,
      dstFs: fsName(dstFs),
      dstRemote,
      _async: true,
    },
  );
  return response.jobid;
}

export async function moveFile(
  srcFs: string,
  srcRemote: string,
  dstFs: string,
  dstRemote: string,
): Promise<number> {
  const response = await rcloneClient.call<{ jobid: number }>(
    "operations/movefile",
    {
      srcFs: fsName(srcFs),
      srcRemote,
      dstFs: fsName(dstFs),
      dstRemote,
      _async: true,
    },
  );
  return response.jobid;
}

/** Copy a file or a complete directory, returning the async job ID. */
export async function copyEntry(
  srcFs: string,
  srcRemote: string,
  dstFs: string,
  dstRemote: string,
  isDir: boolean,
): Promise<number> {
  if (!isDir) return copyFile(srcFs, srcRemote, dstFs, dstRemote);
  const response = await rcloneClient.call<{ jobid: number }>("sync/copy", {
    srcFs: fsPath(srcFs, srcRemote),
    dstFs: fsPath(dstFs, dstRemote),
    createEmptySrcDirs: true,
    _async: true,
  });
  return response.jobid;
}

/** Move a file or a complete directory, returning the async job ID. */
export async function moveEntry(
  srcFs: string,
  srcRemote: string,
  dstFs: string,
  dstRemote: string,
  isDir: boolean,
): Promise<number> {
  if (!isDir) return moveFile(srcFs, srcRemote, dstFs, dstRemote);
  const response = await rcloneClient.call<{ jobid: number }>("sync/move", {
    srcFs: fsPath(srcFs, srcRemote),
    dstFs: fsPath(dstFs, dstRemote),
    createEmptySrcDirs: true,
    deleteEmptySrcDirs: true,
    _async: true,
  });
  return response.jobid;
}

export async function deleteFile(fs: string, remote: string): Promise<void> {
  await rcloneClient.call("operations/deletefile", { fs: fsName(fs), remote });
}

export async function purgeDir(fs: string, remote: string): Promise<number> {
  const response = await rcloneClient.call<{ jobid: number }>(
    "operations/purge",
    { fs: fsName(fs), remote, _async: true },
  );
  if (!response.jobid) throw new Error("rclone returned no purge job ID");
  return response.jobid;
}

export async function createFolder(fs: string, remote: string): Promise<void> {
  await rcloneClient.call("operations/mkdir", { fs: fsName(fs), remote });
}

export async function getAbout(fs: string): Promise<AboutResponse> {
  return rcloneClient.call<AboutResponse>("operations/about", {
    fs: fsName(fs),
  });
}

export async function getStat(
  fs: string,
  remote: string,
): Promise<{ item: RcloneFile | null }> {
  return rcloneClient.call<{ item: RcloneFile | null }>("operations/stat", {
    fs: fsName(fs),
    remote,
  });
}

export async function listRemotes(): Promise<string[]> {
  const response = await rcloneClient.call<{ remotes: string[] }>(
    "config/listremotes",
  );
  return (response.remotes ?? []).map((remote) => remote.replace(/:$/, ""));
}

export async function getRemoteConfig(
  name: string,
): Promise<Record<string, string>> {
  return rcloneClient.call<Record<string, string>>("config/get", { name });
}

export async function getJobStatus(jobId: number): Promise<RcloneJobStatus> {
  return rcloneClient.call<RcloneJobStatus>("job/status", { jobid: jobId });
}

export async function getJobStats(group: string): Promise<RcloneStats> {
  return rcloneClient.call<RcloneStats>("core/stats", { group, short: true });
}

export async function listJobs(): Promise<{ jobids: number[] }> {
  return rcloneClient.call<{ jobids: number[] }>("job/list");
}

export async function stopJob(jobId: number): Promise<void> {
  await rcloneClient.call("job/stop", { jobid: jobId });
}

export async function getVersion(): Promise<string> {
  const response = await rcloneClient.call<{ version: string }>("core/version");
  return response.version;
}
