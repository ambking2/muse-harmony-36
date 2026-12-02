import { DynamicNotifications, NowPlayingIsland } from "@/components/ios/dynamic-island";

/** Full-tier global notification and playback island surface. */
export default function FullFxIsland() {
  return (
    <DynamicNotifications duration={3600}>
      <NowPlayingIsland />
    </DynamicNotifications>
  );
}
