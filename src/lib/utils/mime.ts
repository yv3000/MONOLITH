import { extname } from "./path";

export type FileCategory =
  | "image"
  | "video"
  | "audio"
  | "document"
  | "spreadsheet"
  | "presentation"
  | "archive"
  | "code"
  | "text"
  | "pdf"
  | "folder"
  | "other";

const EXT_MAP: Record<string, FileCategory> = {
  // images
  jpg: "image", jpeg: "image", png: "image", gif: "image", webp: "image",
  bmp: "image", svg: "image", heic: "image", avif: "image", ico: "image",
  // video
  mp4: "video", mov: "video", mkv: "video", webm: "video", avi: "video",
  flv: "video", wmv: "video", m4v: "video",
  // audio
  mp3: "audio", wav: "audio", flac: "audio", aac: "audio", ogg: "audio",
  m4a: "audio", opus: "audio",
  // documents
  doc: "document", docx: "document", odt: "document", rtf: "document",
  // spreadsheets
  xls: "spreadsheet", xlsx: "spreadsheet", ods: "spreadsheet", csv: "spreadsheet",
  // presentations
  ppt: "presentation", pptx: "presentation", odp: "presentation", key: "presentation",
  // archives
  zip: "archive", tar: "archive", gz: "archive", rar: "archive", "7z": "archive",
  bz2: "archive", xz: "archive",
  // code
  js: "code", ts: "code", jsx: "code", tsx: "code", py: "code", rs: "code",
  go: "code", java: "code", c: "code", cpp: "code", h: "code", cs: "code",
  rb: "code", php: "code", html: "code", css: "code", json: "code", yaml: "code",
  yml: "code", toml: "code", xml: "code", sh: "code", sql: "code",
  // text
  txt: "text", md: "text", log: "text",
  // pdf
  pdf: "pdf",
};

/** Detect file category from filename extension. */
export function fileCategory(filename: string, isDir = false): FileCategory {
  if (isDir) return "folder";
  return EXT_MAP[extname(filename)] ?? "other";
}

/** Whether file can be previewed inline. */
export function isPreviewable(filename: string): boolean {
  const cat = fileCategory(filename);
  return ["image", "pdf", "text", "code"].includes(cat);
}
