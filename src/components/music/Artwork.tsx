import { useArtwork } from "@/hooks/use-artwork";
import { TILE_CLASS, tileFor } from "@/lib/tile";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Artwork({
  track,
  size = 300,
  className,
  rounded = "rounded-xl",
}: {
  track: Pick<Track, "source" | "pic_id" | "name" | "picUrl"> | undefined;
  size?: number;
  className?: string;
  rounded?: string;
}) {
  // All thumbnails share the 300px cache key; only the full player uses 800px.
  const imageUrl = useArtwork(track, size >= 700 ? 800 : 300);
  // A square waiting on its cover is not a loading bar — it is a coloured
  // tile that the picture lands on top of, so the row never jumps and never
  // flashes grey while a slow cover URL resolves.
  const tile =
    TILE_CLASS[tileFor(track ? `${track.source}:${track.pic_id ?? track.name}` : undefined)];
  return (
    <div className={cn("relative overflow-hidden", tile, rounded, className)}>
      {imageUrl && (
        <img
          src={imageUrl}
          alt={track?.name ?? ""}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}
