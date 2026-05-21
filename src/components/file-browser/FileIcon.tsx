import {
  File,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Folder,
  Presentation,
  type LucideIcon,
} from "lucide-react";
import { fileCategory, type FileCategory } from "@/lib/utils/mime";
import { categoryColor } from "@/lib/utils/colors";
import { cn } from "@/lib/utils";

const ICON_BY_CATEGORY: Record<FileCategory, LucideIcon> = {
  image: FileImage,
  video: FileVideo,
  audio: FileAudio,
  document: FileText,
  spreadsheet: FileSpreadsheet,
  presentation: Presentation,
  archive: FileArchive,
  code: FileCode,
  text: FileText,
  pdf: FileText,
  folder: Folder,
  other: File,
};

interface FileIconProps {
  filename: string;
  isDir: boolean;
  size?: number;
  className?: string;
}

export default function FileIcon({
  filename,
  isDir,
  size = 18,
  className,
}: FileIconProps) {
  const cat = fileCategory(filename, isDir);
  const Icon = ICON_BY_CATEGORY[cat];
  return (
    <Icon
      size={size}
      style={{ color: categoryColor(cat) }}
      className={cn("shrink-0", className)}
    />
  );
}
