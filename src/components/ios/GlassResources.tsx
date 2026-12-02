import { GlassDefs } from "@/components/ios/GlassDefs";
import { GlassStyles } from "@/components/liquid-glass";

/** Heavy SVG filters and shared glass styles, loaded only in full FX mode. */
export default function GlassResources() {
  return (
    <>
      <GlassStyles />
      <GlassDefs />
    </>
  );
}
