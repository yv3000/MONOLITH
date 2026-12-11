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
import {
  addProviderKeys,
  addProviderOAuth,
  removeProvider,
} from "@/lib/tauri/daemon";
import { listRemotes } from "@/lib/rclone/operations";
import { sanitizeRemoteName, uniqueRemoteName } from "@/lib/rclone/types";
import ProviderIcon from "./ProviderIcon";

const PROVIDERS_LIST = [
  "drive",
  "dropbox",
  "onedrive",
  "box",
  "pcloud",
  "mega",
  "yandex",
] as const;

type AuthMethod = "oauth" | "keys" | "password" | "url";

interface AddProviderModalProps {
  children: ReactNode;
}

const KEY_FIELDS: Record<
  string,
  Array<{ name: string; label: string; type?: "text" | "password" }>
> = {
  mega: [
    { name: "user", label: "Email" },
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
  const [picked, setPicked] = useState<string[]>([]);
  const fetchProviders = useProviderStore((state) => state.fetchProviders);
  const providers = useProviderStore((state) => state.providers);
  const taken = providers.flatMap((p) => (p.pool ? [p.id, p.pool] : [p.id]));
  const combinable = providers.filter(
    (p) =>
      p.type !== "union" &&
      p.type !== "chunker" &&
      sanitizeRemoteName(p.id) === p.id,
  );
  const isCombine = selected === "chunker";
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
    setPicked([]);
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
      const name = remoteName.trim();
      if (isCombine) {
        const pool = `${name}-pool`;
        if (picked.length < 2) throw new Error("Pick at least two clouds to combine.");
        const all = await listRemotes();
        const clash = [name, pool].find((n) => all.includes(n));
        if (clash) {
          throw new Error(
            `A cloud named \`${clash}\` already exists. Choose a different name.`,
          );
        }
        // Union spreads new files onto the account with most free space (mfs);
        // chunker splits big files into 1G parts so no single account limits file size.
        await addProviderKeys("union", pool, {
          upstreams: picked.map((r) => `${r}:`).join(" "),
          create_policy: "mfs",
        });
        try {
          await addProviderKeys("chunker", name, {
            remote: `${pool}:`,
            chunk_size: "1G",
          });
        } catch (error) {
          await removeProvider(pool).catch(() => {});
          throw error;
        }
      } else if (auth === "oauth") {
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
              {isCombine
                ? "Pool two or more clouds into one. Big files are split into 1 GB parts and spread across the accounts with the most free space."
                : isOauth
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
                    setRemoteName(uniqueRemoteName(type, taken));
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
            <Button
              variant="outline"
              className="col-span-3"
              disabled={combinable.length < 2}
              title={
                combinable.length < 2
                  ? "Connect at least two clouds first"
                  : undefined
              }
              onClick={() => {
                setSelected("chunker");
                setRemoteName(uniqueRemoteName("combined", taken));
                setStep("configure");
              }}
            >
              Combine clouds
            </Button>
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
                  setRemoteName(sanitizeRemoteName(event.target.value))
                }
                placeholder="e.g. my-google-drive"
              />
              <p className="text-xs text-muted-foreground">
                Lowercase letters, numbers, hyphens, underscores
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

            {isCombine && (
              <fieldset className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
                <legend className="text-sm font-medium">Clouds to combine</legend>
                {combinable.map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={picked.includes(p.id)}
                      onChange={(event) =>
                        setPicked((list) =>
                          event.target.checked
                            ? [...list, p.id]
                            : list.filter((id) => id !== p.id),
                        )
                      }
                    />
                    {p.displayName}
                  </label>
                ))}
              </fieldset>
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
                disabled={
                  connecting || !remoteName.trim() || (isCombine && picked.length < 2)
                }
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
