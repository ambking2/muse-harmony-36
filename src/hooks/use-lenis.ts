import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Smooth scrolling, scoped to whatever route mounts it (home only today).
 *
 * Lenis drives the *real* scroll position rather than a transform, so
 * framer-motion's `useScroll`, the pinned sticky layers and the WebGL scene
 * all keep reading `window.scrollY` exactly as before. It stays off under
 * reduced motion and on coarse-pointer / touch devices, where native momentum
 * scrolling already feels right and Lenis would only add latency.
 */
export function useLenis(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    let raf = 0;
    const loop = (time: number) => {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, [enabled]);
}
