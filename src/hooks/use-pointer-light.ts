import { useEffect } from "react";

// Resolve targets when the route tree changes, never inside the pointer frame.
const TARGETS = ".dock-hero, .screen-back-button, .spotlight";

export function usePointerLight(): void {
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.fx !== "full") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let targets = Array.from(document.querySelectorAll<HTMLElement>(TARGETS));
    let frame = 0;
    let clientX = 0;
    let clientY = 0;

    const refreshTargets = () => {
      targets = Array.from(document.querySelectorAll<HTMLElement>(TARGETS));
    };

    const observer = new MutationObserver(refreshTargets);
    observer.observe(root, { childList: true, subtree: true });

    const flush = () => {
      frame = 0;
      if (root.dataset.glass === "off") return;

      for (const element of targets) {
        const rect = element.getBoundingClientRect();
        element.style.setProperty("--mx", `${clientX - rect.left}px`);
        element.style.setProperty("--my", `${clientY - rect.top}px`);
      }
    };

    const move = (event: PointerEvent) => {
      clientX = event.clientX;
      clientY = event.clientY;
      if (!frame) frame = requestAnimationFrame(flush);
    };

    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
}
