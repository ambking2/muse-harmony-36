import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { SmoothScroll } from "@/components/SmoothScroll";
import { AppShell } from "@/components/layout/AppShell";

import appCss from "../styles.css?url";
// Vite fingerprints these local assets. Preload only the two most common
// weights; Light and Medium are discovered by CSS when those weights are used.
import peydaRegular from "../assets/fonts/PeydaWebFaNum-Regular.woff2?url";
import peydaBold from "../assets/fonts/PeydaWebFaNum-Bold.woff2?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { DynamicNotifications, NowPlayingIsland } from "@/components/ios/dynamic-island";
import { useSession } from "@/lib/account";
import { initGlassMode, useGlassMode } from "@/lib/glass";
import { useFxTier } from "@/lib/fx-tier";
import { initTheme } from "@/lib/theme";
import { useAccountLibrary } from "@/lib/library-sync";
import { AudioEngine } from "@/hooks/use-audio-engine";
import { useLibrary } from "@/stores/library";

const LazyWebAppInstallPrompt = lazy(() => import("@/components/pwa/WebAppInstallPrompt"));
const LazyGlassResources = lazy(() => import("@/components/ios/GlassResources"));

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">صفحه پیدا نشد</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          صفحه‌ای که دنبالش بودید وجود ندارد یا جابه‌جا شده است.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            بازگشت به خانه
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">این صفحه باز نشد</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          مشکلی پیش آمد. می‌توانید دوباره تلاش کنید یا به خانه برگردید.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            تلاش دوباره
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            خانه
          </a>
        </div>
      </div>
    </div>
  );
}
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", media: "(prefers-color-scheme: light)", content: "#eff0f5" },
      { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#0b0810" },
      { title: "muis — پخش‌کننده‌ی موسیقی فارسی" },
      {
        name: "description",
        content:
          "muis یک پخش‌کننده‌ی موسیقی فارسی‌محور با رابط شیشه‌ای، متن ترانه‌ی همگام، پخش آفلاین و صف هوشمند است.",
      },
      { name: "author", content: "muis" },
      { property: "og:locale", content: "fa_IR" },
      { property: "og:title", content: "muis — پخش‌کننده‌ی موسیقی فارسی" },
      {
        property: "og:description",
        content: "پخش، دانلود و سازماندهیی موسیقی‌های ایرانی و جهانی، هرجا که باشید.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "google-site-verification", content: "y1gJ7HR5Fh6DdLcG3vk8qDQsGe_qe-gypZpCNUnEiWg" },
      { name: "google-site-verification", content: "1DgiRs70wD4VazkZGjKs8MWordXlF7dVnQcMaAApI58" },
      { name: "google-site-verification", content: "r0byRpUoG8Q_woUF6a6bAnsuqJ4Sl2pzc_8YMmFalRo" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: peydaRegular,
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: peydaBold,
        crossOrigin: "anonymous",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/favicon.ico" },
    ],
    // Applies the saved glass preference before the first paint. Doing it in
    // an effect would paint one frame of the wrong appearance on every load.
    // Only the "off" case is written: no attribute means the default, which is
    // glass on — so the server-rendered HTML already matches the common case.
     scripts: [
      {
        // Set the visual-effects budget before React hydrates or the first
        // meaningful paint. Unknown devices stay on the conservative tier.
        children: `try{var r=document.documentElement,n=navigator,c=n.connection||{},m=n.deviceMemory,h=n.hardwareConcurrency||0,f=matchMedia("(pointer:fine)").matches&&!c.saveData&&!matchMedia("(prefers-reduced-motion: reduce)").matches,t="lite";if(f&&h>4&&(m===undefined||m>4))t="full";else if(f&&h>2)t="mid";r.dataset.fx=t;window.dispatchEvent(new Event("muis:fx-tier-change"))}catch(e){document.documentElement.dataset.fx="lite"}`,
      },
      {
        children: `try{if(localStorage.getItem("muis-theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`,
      },
      {
        children: `try{if(localStorage.getItem("muis-glass")==="off")document.documentElement.dataset.glass="off"}catch(e){}`,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" data-fx="lite">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/**
 * Playlists, favourites and history follow the account rather than the device,
 * so signing in brings them with it. Signed out, nothing happens and the
 * library stays where it was: on this machine.
 *
 * A component of its own because it reads the session, and the session is a
 * query — which needs the QueryClientProvider below it to already be mounted.
 */
function AccountLibrarySync() {
  const session = useSession();
  useAccountLibrary(session.data?.username ?? null);
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const hydrateDownloads = useLibrary((s) => s.hydrateDownloads);
  const fxTier = useFxTier();
  const glassMode = useGlassMode();
  const [loadInstallPrompt, setLoadInstallPrompt] = useState(false);
  const [enableFullFx, setEnableFullFx] = useState(false);

  // The inline head script has already put the saved glass mode on the root
  // element; this syncs the module store that the settings switch reads, so the
  // toggle never shows the wrong position on first paint.
  useEffect(initGlassMode, []);
  useEffect(initTheme, []);

  // Rebuild offline object URLs from IndexedDB once, on first paint.
  useEffect(() => {
    void hydrateDownloads();
  }, [hydrateDownloads]);

  // Heavy glass resources and the dynamic island mount only when the root
  // attribute and the user's saved glass preference both permit full FX.
  useEffect(() => {
    setEnableFullFx(fxTier === "full" && document.documentElement.dataset.glass !== "off");
  }, [fxTier, glassMode]);

  // Capture beforeinstallprompt immediately, but defer the UI chunk until a
  // returning visitor interacts or the browser reaches an idle window.
  useEffect(() => {
    const w = window as Window & { __muisInstallPrompt?: Event | null };
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      w.__muisInstallPrompt = event;
    };
    const onInstalled = () => {
      w.__muisInstallPrompt = null;
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    let previousVisits = 0;
    let dismissed = false;
    try {
      previousVisits = Number(localStorage.getItem("muis-install-visits") ?? "0");
      localStorage.setItem("muis-install-visits", String(previousVisits + 1));
      dismissed = localStorage.getItem("muis-install-dismissed") === "1";
    } catch {
      // If storage is unavailable, defer to idle rather than blocking the UI.
      previousVisits = 1;
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (previousVisits < 1 || dismissed || standalone) {
      return () => {
        window.removeEventListener("beforeinstallprompt", onBeforeInstall);
        window.removeEventListener("appinstalled", onInstalled);
      };
    }

    let loaded = false;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    const load = () => {
      if (loaded) return;
      loaded = true;
      setLoadInstallPrompt(true);
      window.removeEventListener("pointerdown", load);
      window.removeEventListener("keydown", load);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
    window.addEventListener("pointerdown", load, { once: true, passive: true });
    window.addEventListener("keydown", load, { once: true });
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(load, { timeout: 5000 });
    } else {
      timeoutId = window.setTimeout(load, 5000);
    }

    return () => {
      window.removeEventListener("pointerdown", load);
      window.removeEventListener("keydown", load);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* One place that teaches every animation in the app to listen to the OS.
          `reducedMotion="user"` keeps opacity and colour transitions — so state
          changes are still legible — and drops the travel, the springs and the
          shared-element morphs. Doing it here rather than per component means
          no screen can forget. */}
      <MotionConfig reducedMotion="user">
        <SmoothScroll />
        {enableFullFx && (
          <Suspense fallback={null}>
            <LazyGlassResources />
          </Suspense>
        )}
        {loadInstallPrompt && (
          <Suspense fallback={null}>
            <LazyWebAppInstallPrompt />
          </Suspense>
        )}
        {/* Global audio engine — must live above the route outlet so playback persists across navigation. */}
        <AudioEngine />
        <AccountLibrarySync />
        {pathname === "/studio" ? (
          <Outlet />
        ) : enableFullFx ? (
          <DynamicNotifications duration={3600}>
            <NowPlayingIsland />
            <AppShell>
              <Outlet />
            </AppShell>
          </DynamicNotifications>
        ) : (
          <AppShell>
            <Outlet />
          </AppShell>
        )}
      </MotionConfig>
    </QueryClientProvider>
  );
}
