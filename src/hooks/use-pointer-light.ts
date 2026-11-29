import { useEffect } from "react";

// Only elements that actually render pointer-following highlights receive updates.
// Avoid writing inherited variables to <html> on every animation frame.
const TARGETS = ".dock-hero, .screen-back-button, .spotlight";

export function usePointerLight(): void {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const root = document.documentElement;
    let frame = 0;
    let x = 0;
    let y = 0;

    const flush = () => {
      frame = 0;
      if (root.dataset.glass === "off") return;
      document.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
        el.style.setProperty("--mx", `${x}px`);
        el.style.setProperty("--my", `${y}px`);
      });
    };

    const move = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(flush);
    };

    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
}
