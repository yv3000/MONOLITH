export type RuleConditionType =
  | "extension"
  | "size_gt"
  | "size_lt"
  | "name_contains"
  | "folder";

export interface RoutingRule {
  id: string;
  name: string;
  condition: {
    type: RuleConditionType;
    value: string | number;
  };
  /** Target rclone remote name */
  targetProvider: string;
  /** Higher priority wins */
  priority: number;
  enabled: boolean;
}

export interface AppSettings {
  theme: "light" | "dark" | "system";
  defaultProvider?: string;
  routingRules: RoutingRule[];
  /** Auto-start daemon on app launch (default true) */
  autoStartDaemon: boolean;
  /** Confirm before deleting */
  confirmDelete: boolean;
  /** Show hidden files (names starting with `.`) */
  showHidden: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  routingRules: [],
  autoStartDaemon: true,
  confirmDelete: true,
  showHidden: false,
};
