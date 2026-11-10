import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import crestSrc from "@/assets/buruj-crest.jpeg";

const crest = { url: crestSrc };
const DISMISS_KEY = "bsa-install-dismissed-until";
const LEGACY_DISMISS_KEY = "bsa-install-dismissed";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type InstallPlatform = "ios" | "android" | "desktop";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [platform, setPlatform] = useState<InstallPlatform>("desktop");
  const [open, setOpen] = useState(false);
  const [secure, setSecure] = useState(true);

  useEffect(() => {
    if (isStandalone() || window.self !== window.top) return;
    const canInstall =
      window.isSecureContext || /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
    setSecure(canInstall);

    try {
      const dismissedUntil = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
      if (dismissedUntil > Date.now()) return;
      window.localStorage.removeItem(LEGACY_DISMISS_KEY);
      window.localStorage.removeItem(DISMISS_KEY);
    } catch {
      // Installation help should remain available when storage is blocked.
    }

    const userAgent = navigator.userAgent;
    const isIOS =
      /iphone|ipad|ipod/i.test(userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setPlatform(isIOS ? "ios" : /android/i.test(userAgent) ? "android" : "desktop");

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setEvt(event as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    if (canInstall && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }

    const timer = window.setTimeout(() => setOpen(true), 4500);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.clearTimeout(timer);
    };
  }, []);

  const close = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now() + SNOOZE_MS));
    } catch {
      // Closing the prompt still works without persistent storage.
    }
    setOpen(false);
  };

  const install = async () => {
    if (!evt) return;
    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      setEvt(null);
      if (choice.outcome === "accepted") close();
      else setOpen(false);
    } catch {
      setEvt(null);
      setOpen(false);
    }
  };

  if (!open) return null;

  if (!secure) {
    return (
      <aside
        className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md animate-in slide-in-from-bottom-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl md:bottom-6"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3 pr-5">
          <Download className="mt-1 h-5 w-5 shrink-0 text-sky" />
          <div>
            <p className="font-display text-lg font-bold uppercase">
              App install will activate after SSL
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              You can browse all images now. Once HTTPS is repaired, reload this site and the
              offline PWA will register automatically.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" className="mt-3 w-full" onClick={close}>
          Got it
        </Button>
      </aside>
    );
  }

  const instructions =
    platform === "ios"
      ? "Tap Share, then choose Add to Home Screen."
      : platform === "android"
        ? "Open your browser menu (⋮) and choose Install app or Add to Home screen."
        : "Use your browser’s Install icon or menu and choose Install Buruj Sports Academy.";

  return (
    <aside
      className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md animate-in slide-in-from-bottom-4 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl md:bottom-6"
      role="region"
      aria-label="Install Buruj Sports Academy"
      aria-live="polite"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Close installation information"
        className="absolute right-2 top-2 rounded-full p-1 text-muted-foreground hover:bg-muted"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-center gap-3 pr-5">
        <img src={crest.url} alt="" className="h-12 w-12 rounded-xl object-contain" />
        <div>
          <p className="font-display text-lg font-bold uppercase">Install the Buruj app</p>
          <p className="text-sm text-muted-foreground">Quick access from your home screen.</p>
        </div>
      </div>
      {evt ? (
        <div className="mt-3 flex gap-2">
          <Button className="flex-1" onClick={() => void install()}>
            <Download className="mr-1 h-4 w-4" />
            Install app
          </Button>
          <Button variant="outline" onClick={close}>
            Not now
          </Button>
        </div>
      ) : (
        <>
          <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed">
            {platform === "ios" ? (
              <Share className="mt-0.5 h-4 w-4 shrink-0 text-sky" />
            ) : (
              <Download className="mt-0.5 h-4 w-4 shrink-0 text-sky" />
            )}
            <span>{instructions}</span>
          </p>
          <Button variant="outline" size="sm" className="mt-3 w-full" onClick={close}>
            Not now
          </Button>
        </>
      )}
    </aside>
  );
}
