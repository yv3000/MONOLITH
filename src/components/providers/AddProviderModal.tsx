import { type ReactNode, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { useProviderStore, PROVIDER_META } from "@/stores/providerStore";
import { providerColor } from "@/lib/utils/colors";
import { addProviderKeys, addProviderOAuth } from "@/lib/tauri/daemon";
import ProviderIcon from "./ProviderIcon";

const PROVIDERS_LIST = [
  "drive",
  "dropbox",
  "onedrive",
  "box",
  "pcloud",
  "s3",
  "b2",
  "r2",
  "azureblob",
  "googlecloudstorage",
  "mega",
  "sftp",
  "ftp",
  "webdav",
] as const;

type AuthMethod = "oauth" | "keys" | "password" | "url";

interface AddProviderModalProps {
  children: ReactNode;
}

const KEY_FIELDS: Record<
  string,
  Array<{ name: string; label: string; type?: "text" | "password" }>
> = {
  s3: [
    { name: "provider", label: "Provider (e.g. AWS, Wasabi)" },
    { name: "access_key_id", label: "Access Key ID" },
    { name: "secret_access_key", label: "Secret Access Key", type: "password" },
    { name: "region", label: "Region (e.g. us-east-1)" },
    { name: "endpoint", label: "Custom endpoint (optional)" },
  ],
  b2: [
    { name: "account", label: "Application Key ID" },
    { name: "key", label: "Application Key", type: "password" },
  ],
  r2: [
    { name: "access_key_id", label: "Access Key ID" },
    { name: "secret_access_key", label: "Secret Access Key", type: "password" },
    { name: "endpoint", label: "Endpoint (account-id.r2.cloudflarestorage.com)" },
  ],
  azureblob: [
    { name: "account", label: "Storage Account Name" },
    { name: "key", label: "Storage Account Key", type: "password" },
  ],
  googlecloudstorage: [
    { name: "project_number", label: "Project Number" },
    { name: "service_account_file", label: "Service Account JSON path" },
  ],
  mega: [
    { name: "user", label: "Email" },
    { name: "pass", label: "Password", type: "password" },
  ],
  sftp: [
    { name: "host", label: "Hostname" },
    { name: "user", label: "Username" },
    { name: "port", label: "Port (default 22)" },
    { name: "pass", label: "Password (or use key_file)", type: "password" },
  ],
  ftp: [
    { name: "host", label: "Hostname" },
    { name: "user", label: "Username" },
    { name: "pass", label: "Password", type: "password" },
    { name: "port", label: "Port (default 21)" },
  ],
  webdav: [
    { name: "url", label: "URL" },
    { name: "vendor", label: "Vendor (nextcloud, owncloud, sharepoint, other)" },
    { name: "user", label: "Username" },
    { name: "pass", label: "Password", type: "password" },
  ],
};

export default function AddProviderModal({ children }: AddProviderModalProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"pick" | "configure">("pick");
  const [selected, setSelected] = useState<string | null>(null);
  const [remoteName, setRemoteName] = useState("");
  const [keyValues, setKeyValues] = useState<Record<string, string>>({});
  const [connecting, setConnecting] = useState(false);
  const [oauthCancelHelp, setOauthCancelHelp] = useState(false);
  const fetchProviders = useProviderStore((state) => state.fetchProviders);
  const { toast } = useToast();
  const meta = selected ? PROVIDER_META[selected] : undefined;
  const isOauth = meta?.auth === "oauth";

  const reset = () => {
    setStep("pick");
    setSelected(null);
    setRemoteName("");
    setKeyValues({});
    setConnecting(false);
    setOauthCancelHelp(false);
  };

  const close = () => {
    setOpen(false);
    window.setTimeout(reset, 200);
  };

  const showOauthCancelHelp = () => {
    setOauthCancelHelp(true);
    toast({
      title: "Cancel OAuth in your browser",
      description:
        "Close the authorization browser window. MONOLITH stops waiting after five minutes; then you can retry.",
    });
  };

  const handleConnect = async () => {
    if (!selected || !remoteName.trim()) return;
    setConnecting(true);
    setOauthCancelHelp(false);
    try {
      const auth: AuthMethod = meta?.auth ?? "keys";
      if (auth === "oauth") {
        await addProviderOAuth(selected, remoteName.trim());
      } else {
        const parameters = Object.fromEntries(
          Object.entries(keyValues).filter(([, value]) => value.trim() !== ""),
        );
        await addProviderKeys(selected, remoteName.trim(), parameters);
      }
      toast({
        title: "Cloud connected",
        description: `${meta?.name ?? selected} added successfully.`,
      });
      await fetchProviders();
      close();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Connection failed",
        description: String(error),
      });
    } finally {
      setConnecting(false);
    }
  };

  const fields = selected ? KEY_FIELDS[selected] ?? [] : [];

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && connecting && isOauth) {
          showOauthCancelHelp();
          return;
        }
        setOpen(nextOpen);
        if (!nextOpen) window.setTimeout(reset, 200);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {step === "pick"
              ? "Connect Cloud Storage"
              : `Connect ${meta?.name ?? selected}`}
          </DialogTitle>
          {step === "configure" && (
            <DialogDescription>
              {isOauth
                ? "Your browser will open to authorize. Tokens stay in your local rclone.conf."
                : "Enter your credentials. They stay in your local rclone.conf."}
            </DialogDescription>
          )}
        </DialogHeader>

        {step === "pick" && (
          <div className="grid grid-cols-3 gap-2 pt-2 max-h-[60vh] overflow-y-auto">
            {PROVIDERS_LIST.map((type) => {
              const provider = PROVIDER_META[type];
              return (
                <button
                  key={type}
                  onClick={() => {
                    setSelected(type);
                    setRemoteName(type);
                    setStep("configure");
                  }}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg border border-border hover:bg-accent transition-colors"
                >
                  <ProviderIcon
                    icon={provider.icon}
                    color={providerColor(type)}
                    size={36}
                  />
                  <span className="text-xs font-medium text-center leading-tight">
                    {provider.name}
                  </span>
                  <Badge variant="outline" className="text-[10px] py-0">
                    {provider.auth}
                  </Badge>
                </button>
              );
            })}
          </div>
        )}

        {step === "configure" && selected && (
          <div className="space-y-4 pt-2">
            <div className="space-y-1">
              <label htmlFor="provider-remote-name" className="text-sm font-medium">
                Remote name
              </label>
              <Input
                id="provider-remote-name"
                value={remoteName}
                onChange={(event) =>
                  setRemoteName(
                    event.target.value.replace(/\s+/g, "-").toLowerCase(),
                  )
                }
                placeholder="e.g. my-google-drive"
              />
              <p className="text-xs text-muted-foreground">
                Lowercase letters, numbers, hyphens
              </p>
            </div>

            {fields.length > 0 && (
              <div className="space-y-3 max-h-[40vh] overflow-y-auto pr-1">
                {fields.map((field) => (
                  <div key={field.name} className="space-y-1">
                    <label
                      htmlFor={`provider-${field.name}`}
                      className="text-sm font-medium"
                    >
                      {field.label}
                    </label>
                    <Input
                      id={`provider-${field.name}`}
                      type={field.type ?? "text"}
                      value={keyValues[field.name] ?? ""}
                      onChange={(event) =>
                        setKeyValues((values) => ({
                          ...values,
                          [field.name]: event.target.value,
                        }))
                      }
                      autoComplete="off"
                    />
                  </div>
                ))}
              </div>
            )}

            {oauthCancelHelp && (
              <p className="rounded-md border border-border bg-muted/50 p-2 text-xs text-muted-foreground" role="status">
                Close the browser authorization window. This attempt times out
                after five minutes; retry after the failure message appears.
              </p>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  connecting && isOauth
                    ? showOauthCancelHelp()
                    : setStep("pick")
                }
                className="flex-1"
                disabled={connecting && !isOauth}
              >
                {connecting && isOauth ? "Cancel OAuth" : "Back"}
              </Button>
              <Button
                onClick={handleConnect}
                disabled={connecting || !remoteName.trim()}
                className="flex-1"
              >
                {connecting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Connecting…
                  </>
                ) : (
                  "Connect"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
