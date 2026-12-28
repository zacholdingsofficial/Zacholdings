import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "zac_pwa_install_dismissed_at";
const DISMISS_DAYS = 7;

function isRecentlyDismissed() {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const elapsedDays = (Date.now() - Number(raw)) / (1000 * 60 * 60 * 24);
    return elapsedDays < DISMISS_DAYS;
  } catch {
    return false;
  }
}

function isStandaloneMode() {
  if (typeof window === "undefined") return true;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as any).standalone)
  );
}

function isIosSafari() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export default function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (isStandaloneMode() || isRecentlyDismissed()) return;

    if (isIosSafari()) {
      setShowIosHint(true);
      return;
    }

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    setDeferredPrompt(null);
    setShowIosHint(false);
  };

  const handleInstall = async () => {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "dismissed") {
        dismiss();
      } else {
        setDeferredPrompt(null);
      }
    } finally {
      setInstalling(false);
    }
  };

  if (!deferredPrompt && !showIosHint) return null;

  return (
    <div
      role="region"
      aria-label="Install application"
      className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:bottom-6 sm:left-auto sm:right-6 sm:mx-0 print:hidden"
    >
      <div className="flex items-start gap-3">
        <img
          src="/logo.png"
          alt=""
          className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-bold text-[#0f172a]">
              Install Zac Holdings
            </p>
            <button
              type="button"
              aria-label="Dismiss install prompt"
              onClick={dismiss}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={15} />
            </button>
          </div>

          {showIosHint ? (
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Tap{" "}
              <span className="inline-flex items-center gap-1 font-semibold text-[#0f172a]">
                <Share size={12} /> Share
              </span>{" "}
              in Safari, then choose{" "}
              <strong className="text-[#0f172a]">Add to Home Screen</strong>.
            </p>
          ) : (
            <>
              <p className="mt-1 text-xs text-slate-500">
                Add to your home screen for full-screen access and faster loading.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void handleInstall()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#1f2f7a] px-4 text-xs font-semibold text-white transition hover:bg-[#17245e] disabled:opacity-50"
                >
                  <Download size={13} />
                  {installing ? "Opening..." : "Install App"}
                </button>
                <button
                  type="button"
                  onClick={dismiss}
                  className="inline-flex min-h-[36px] items-center rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Not now
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}