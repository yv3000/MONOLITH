/** Join path segments with `/`, dropping empties and collapsing duplicates. */
export function joinPath(...parts: string[]): string {
  return parts
    .filter(Boolean)
    .map((part, index) =>
      index === 0
        ? part.replace(/\/+$/, "")
        : part.replace(/^\/+|\/+$/g, ""),
    )
    .filter(Boolean)
    .join("/");
}

/** Get parent directory of a path (returns "" for top-level). */
export function dirname(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  const index = trimmed.lastIndexOf("/");
  return index <= 0 ? "" : trimmed.slice(0, index);
}

/** Get final segment of a path. */
export function basename(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  const index = trimmed.lastIndexOf("/");
  return index < 0 ? trimmed : trimmed.slice(index + 1);
}

export function breadcrumbs(path: string): string[] {
  return path.split("/").filter(Boolean);
}

export function extname(path: string): string {
  const base = basename(path);
  const index = base.lastIndexOf(".");
  return index <= 0 ? "" : base.slice(index + 1).toLowerCase();
}

/** Percent-encode each cloud path segment while preserving `/` separators. */
export function encodeCloudPath(path: string): string {
  return path
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** React Router decodes and normalizes `%2F` to `/`; encode twice to preserve it. */
function encodeRoutePath(path: string): string {
  return path
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(encodeURIComponent(segment)))
    .join("/");
}


/** Decode the one percent layer React Router intentionally leaves in app routes. */
export function decodeRouteParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}


/** Build a browser route for a provider and optional path. */
export function fileRoute(provider: string, path = ""): string {
  const encodedPath = encodeRoutePath(path);
  return `/files/${encodeURIComponent(encodeURIComponent(provider))}${encodedPath ? `/${encodedPath}` : ""}`;
}

/** Build an authenticated rclone `--rc-serve` URL (credentials stay in headers). */
export function rcloneServeUrl(
  baseUrl: string,
  provider: string,
  path: string,
): string {
  return new URL(
    `/[${encodeURIComponent(provider)}:]/${encodeCloudPath(path)}`,
    baseUrl,
  ).toString();
}
