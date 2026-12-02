import { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

/** Shape Chrome hands to beforeinstallprompt; not in the DOM lib yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type InstallWindow = Window & { __muisInstallPrompt?: InstallPromptEvent | null };

/** Loaded only after a returning visitor interacts or the browser is idle. */
export default function WebAppInstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [ios, setIos] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const w = window as InstallWindow;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const isIOS =
      /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIos(isIOS);
    if (isStandalone) return;

    try {
      if (localStorage.getItem("muis-install-dismissed") === "1") return;
    } catch {
      /* private mode: treat as never dismissed */
    }

    if (w.__muisInstallPrompt) {
      setDeferredPrompt(w.__muisInstallPrompt);
      setVisible(true);
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      const prompt = event as InstallPromptEvent;
      w.__muisInstallPrompt = prompt;
      setDeferredPrompt(prompt);
      setVisible(true);
    };
    const onInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
      w.__muisInstallPrompt = null;
      try {
        localStorage.removeItem("muis-install-dismissed");
      } catch {
        /* nothing to clear */
      }
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    // Non-Chromium browsers do not expose beforeinstallprompt. Keep the
    // fallback, but only after this component has been deferred by the root.
    const timer = window.setTimeout(() => setVisible(true), 1800);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setVisible(false);
    setHelpOpen(false);
    try {
      localStorage.setItem("muis-install-dismissed", "1");
    } catch {
      /* private mode: the prompt will simply return next visit */
    }
  };

  const install = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice?.outcome === "accepted") setVisible(false);
      else dismiss();
      return;
    }
    setHelpOpen(true);
  };

  if (!visible) return null;
  return (
    <div className="muis-install-overlay" role="presentation">
      <section
        className="muis-install-card"
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="muis-install-title"
      >
        <div className="muis-install-handle" aria-hidden="true" />
        <button className="muis-install-close" onClick={dismiss} aria-label="بستن اعلان نصب">
          <X size={18} />
        </button>
        <div className="muis-install-heading">
          <div className="muis-install-icon">
            <Smartphone size={24} />
          </div>
          <div className="muis-install-copy">
            <span className="muis-install-eyebrow">تجربه بهتر با muis</span>
            <h2 id="muis-install-title">موسیقی همیشه دم دستت باشه</h2>
            <p>وب‌اپ muis رو نصب کن تا مثل یک برنامه، مستقیم از صفحهٔ اصلی بازش کنی.</p>
          </div>
        </div>
        {!helpOpen ? (
          <button className="btn btn-filled muis-install-primary" onClick={install}>
            <Download size={18} />
            نصب وب‌اپ
          </button>
        ) : (
          <div className="muis-install-help">
            {ios ? (
              <>
                <p>
                  <Share size={17} /> ۱. در Safari روی دکمهٔ اشتراک‌گذاری بزن.
                </p>
                <p>
                  <span className="muis-install-plus">＋</span> ۲. گزینهٔ «افزودن به صفحهٔ اصلی» را
                  انتخاب کن.
                </p>
                <p>۳. روی «افزودن» بزن تا muis نصب شود.</p>
              </>
            ) : (
              <>
                <p>از منوی مرورگر گزینهٔ «Install app» یا «افزودن به صفحهٔ اصلی» را انتخاب کن.</p>
                <p>اگر این گزینه را نمی‌بینی، صفحه را در Chrome باز کن و دوباره امتحان کن.</p>
              </>
            )}
          </div>
        )}
        <button className="btn btn-gray muis-install-later" onClick={dismiss}>
          فعلاً نه
        </button>
      </section>
    </div>
  );
}
