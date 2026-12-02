import { useQuery } from "@tanstack/react-query";

import { getPicUrl, picKey } from "@/lib/gdmusic";
import type { Track } from "@/lib/types";

export type ArtworkSize = 300 | 800;

/** One React Query cache entry per provider artwork id and requested size. */
export function artworkQueryOptions(track: Track, size: ArtworkSize) {
  return {
    queryKey: picKey(track.source, track.pic_id, size),
    staleTime: 30 * 60_000,
    queryFn: () => getPicUrl(track.source, track.pic_id, size),
  };
}

export function useArtwork(track: Track | undefined, size: ArtworkSize): string | null {
  const query = useQuery({
    queryKey: picKey(track?.source ?? "", track?.pic_id ?? "", size),
    enabled: !!track && !!track.pic_id && !track.picUrl,
    staleTime: 30 * 60_000,
    queryFn: () => getPicUrl(track!.source, track!.pic_id, size),
  });

  return track?.picUrl ?? query.data ?? null;
}
