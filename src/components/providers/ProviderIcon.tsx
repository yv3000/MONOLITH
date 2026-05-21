import {
  Box,
  Cloud,
  CloudSnow,
  Database,
  Globe,
  HardDrive,
  Lock,
  Package,
  Server,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, LucideIcon> = {
  cloud: Cloud,
  "cloud-snow": CloudSnow,
  database: Database,
  box: Box,
  package: Package,
  lock: Lock,
  server: Server,
  terminal: Terminal,
  globe: Globe,
  "hard-drive": HardDrive,
};

interface ProviderIconProps {
  /** Icon name from PROVIDER_META */
  icon: string;
  /** Hex color for the badge background */
  color: string;
  /** Pixel size, defaults to 24 */
  size?: number;
  className?: string;
}

export default function ProviderIcon({
  icon,
  color,
  size = 24,
  className,
}: ProviderIconProps) {
  const Icon = ICON_MAP[icon] ?? Cloud;
  const inner = Math.max(12, Math.round(size * 0.55));
  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-md text-white shrink-0",
        className,
      )}
      style={{
        backgroundColor: color,
        width: size,
        height: size,
      }}
    >
      <Icon size={inner} />
    </div>
  );
}
