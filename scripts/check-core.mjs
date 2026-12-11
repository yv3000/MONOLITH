import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  decodeRouteParam,
  fileRoute,
  rcloneServeUrl,
} from "../src/lib/utils/path.ts";
import { matchRoutes } from "react-router-dom";

import { resolveIsMove } from "../src/stores/dragStore.ts";

import {
  parseUnionUpstreams,
  sanitizeRemoteName,
  transferProgress,
  uniqueRemoteName,
} from "../src/lib/rclone/types.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

assert.equal(
  fileRoute("my drive", "folder/report #1?.txt"),
  "/files/my%2520drive/folder/report%2520%25231%253F.txt",
);
const literalPercentRoute = fileRoute("remote%2Fname", "f%2Fg");
assert.equal(
  literalPercentRoute,
  "/files/remote%25252Fname/f%25252Fg",
);
const matched = matchRoutes(
  [{ path: "/files/:provider/*" }],
  literalPercentRoute,
)?.[0]?.params;
assert.ok(matched);
assert.deepEqual(
  {
    provider: decodeRouteParam(matched.provider ?? ""),
    "*": decodeRouteParam(matched["*"] ?? ""),
  },
  { provider: "remote%2Fname", "*": "f%2Fg" },
);
assert.equal(
  rcloneServeUrl(
    "http://127.0.0.1:1234",
    "my drive",
    "folder/report #1?.txt",
  ),
  "http://127.0.0.1:1234/[my%20drive:]/folder/report%20%231%3F.txt",
);
assert.equal(resolveIsMove(true, false), true);
assert.equal(resolveIsMove(true, true), false);
assert.equal(resolveIsMove(false, false), false);
assert.equal(sanitizeRemoteName("My.Drive: 2"), "mydrive-2");
assert.equal(sanitizeRemoteName("x/y'z_1"), "xyz_1");
assert.equal(sanitizeRemoteName("drive-2"), "drive-2");
assert.equal(uniqueRemoteName("drive", []), "drive");
assert.equal(uniqueRemoteName("drive", ["drive"]), "drive-2");
assert.equal(uniqueRemoteName("drive", ["drive", "drive-2"]), "drive-3");
assert.deepEqual(parseUnionUpstreams("gdrive: dropbox:"), ["gdrive", "dropbox"]);
assert.deepEqual(parseUnionUpstreams("a:ro  b:dir:nc c::writeback"), ["a", "b", "c"]);
assert.deepEqual(parseUnionUpstreams(undefined), []);
// Round trip: the upstreams string AddProviderModal writes is what the delete warning reads.
const names = ["drive", "drive-2", "my_box"];
assert.deepEqual(parseUnionUpstreams(names.map((n) => `${n}:`).join(" ")), names);
assert.equal(transferProgress(false, 0, 0), -1);
assert.equal(transferProgress(false, 25, 100), 25);
assert.equal(transferProgress(true, 25, 100), 100);

assert.equal(resolveIsMove(false, true), true);

const mimeFiles = [
  "src/components/file-browser/DropZone.tsx",
  "src/components/providers/ProviderCard.tsx",
  "src/hooks/useDragDrop.ts",
].map((path) => readFileSync(join(root, path), "utf8"));
assert.equal(
  mimeFiles.join("\n").match(/application\/x-monolith/g)?.length,
  6,
  "all six MIME producer/consumer references must move atomically",
);
assert.match(
  readFileSync(join(root, "public/theme-init.js"), "utf8"),
  /monolith-settings/,
);

const excluded = new Set([
  ".git",
  ".kiro",
  "dist",
  "node_modules",
  "target",
  "binaries",
]);
const legacy = new RegExp(["nim", "busher"].join(""), "i");
const textExtensions = new Set([
  ".css",
  ".html",
  ".json",
  ".lock",
  ".md",
  ".mjs",
  ".rs",
  ".svg",
  ".toml",
  ".ts",
  ".tsx",
  ".xml",
]);
const failures = [];
function walk(directory) {
  for (const name of readdirSync(directory)) {
    if (excluded.has(name)) continue;
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      walk(path);
      continue;
    }
    const extension = name.slice(name.lastIndexOf("."));
    if (textExtensions.has(extension) && legacy.test(readFileSync(path, "utf8"))) {
      failures.push(path.slice(root.length + 1));
    }
  }
}
walk(root);
assert.deepEqual(failures, [], `legacy branding remains in: ${failures.join(", ")}`);
console.log("MONOLITH focused checks passed");
