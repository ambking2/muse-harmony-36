import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";

import { CrystalScene } from "@/components/home/CrystalScene";

/**
 * Picks the background stage for the home page.
 *
 * The proven procedural CSS-3D scene (`CrystalScene`) renders on the server and
 * on the first client paint, so there is never a blank hero. Once the client
 * confirms a WebGL context on a capable device (and motion is allowed), the
 * real-time `WebglScene` is lazy-loaded and swapped in. If the chunk fails to
 * load, WebGL throws, or the environment errors, the boundary + Suspense both
 * fall back to the same CSS scene — the page can never lose its stage.
 */

const WebglScene = lazy(() =>
  import("@/components/home/WebglScene").then((m) => ({ default: m.WebglScene })),
);

function webglSupported(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return (
      !!window.WebGLRenderingContext &&
      !!(canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function SceneStage({
  anchorIds,
  reduce,
  quality,
}: {
  anchorIds: string[];
  reduce: boolean;
  quality: "high" | "low";
}) {
  const [webgl, setWebgl] = useState(false);

  useEffect(() => {
    if (reduce || quality === "low") {
      setWebgl(false);
      return;
    }
    if (webglSupported()) setWebgl(true);
  }, [reduce, quality]);

  const css = <CrystalScene anchorIds={anchorIds} reduce={reduce} quality={quality} />;
  // Drop back to the CSS scene as soon as the device is judged slow or motion is reduced.
  if (!webgl || reduce || quality === "low") return css;

  return (
    <SceneBoundary fallback={css}>
      <Suspense fallback={css}>
        <WebglScene quality={quality} />
      </Suspense>
    </SceneBoundary>
  );
}
