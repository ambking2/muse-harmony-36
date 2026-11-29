import { GlassButton } from "@/components/liquid-glass";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Play, Shuffle, ListMusic } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState } from "@/components/ios/EmptyState";
import { Screen } from "@/components/ios/Screen";
import { Section } from "@/components/ios/Section";
import { getPlaylist, searchSmart } from "@/lib/gdmusic";
import { FEATURED_PLAYLISTS } from "@/lib/featured";
import { TrackRow } from "@/components/music/TrackRow";
import { Artwork } from "@/components/music/Artwork";
import { usePlayer } from "@/stores/player";
import { toast } from "sonner";

export const Route = createFileRoute("/mix/$id")({
  head: () => ({ meta: [{ title: "پلی‌لیست — muis" }] }),
  component: MixPage,
});

function MixPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const featuredQuery = useQuery({ queryKey: ["featured-playlists"], queryFn: async () => { const response = await fetch("/api/featured-playlists"); if (!response.ok) throw new Error("featured playlists unavailable"); return (await response.json() as { playlists: typeof FEATURED_PLAYLISTS }).playlists; }, staleTime: 60_000 });
  const curatedList = featuredQuery.data ?? (featuredQuery.isError ? FEATURED_PLAYLISTS : []);
  const curated = curatedList.find((p) => p.id === id);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["mix", id, curated?.query, curated?.title, curated?.tracks],
    enabled: featuredQuery.isFetched,
    staleTime: 60 * 60_000,
    queryFn: async () => {
      if (curated && Array.isArray(curated.tracks)) {
        return { id, name: curated.title, cover: curated.tracks[0]?.pic_id ?? "", tracks: curated.tracks };
      }
      if (curated?.query) {
        const tracks = await searchSmart(curated.query, { count: 30, iranianFirst: true });
        if (!tracks.length) return null;
        return { id, name: curated.title, cover: tracks[0]?.pic_id ?? "", tracks };
      }
      return getPlaylist("netease", id);
    },
  });
  const tracks = data?.tracks ?? [];
  const coverTrack = tracks[0];
  const unavailable = isError || (data === null && !isLoading);

  return (
    <AppShell>
      <Screen title="پلی‌لیست" back={{ to: "/explore" }} largeTitle={false}>
        <div className="pt-2">
          {isLoading && (
            <div className="flex min-h-[50vh] items-center justify-center">
              <Loader2 className="size-6 animate-spin text-ios-label-secondary" />
            </div>
          )}

          {unavailable && (
            <EmptyState
              icon={ListMusic}
              title="آهنگ‌های این پلی‌لیست دریافت نشد"
              description="سرویس موسیقی این فهرست را برنگرداند. به صفحه کشف برگردید و یک پلی‌لیست دیگر را امتحان کنید."
              action={
                <GlassButton material="tinted" pull={false}
                  type="button"
                  onClick={() => navigate({ to: "/explore" })}
                  className="btn btn-filled"
                >
                  برگشت به پلی‌لیست‌ها
                </GlassButton>
              }
            />
          )}

          {data && (
            <div>
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-end">
                <div className="w-40 shrink-0 sm:w-52">
                  {coverTrack ? (
                    <Artwork
                      track={coverTrack}
                      size={500}
                      className="aspect-square w-full"
                      rounded="rounded-card"
                    />
                  ) : (
                    <div className="skeleton aspect-square w-full rounded-card" />
                  )}
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-right">
                  <p className="type-footnote text-ios-label-secondary">پلی‌لیست</p>
                  <h1 className="type-title-1 mt-1 text-balance">
                    {curated?.title || data.name || "بدون نام"}
                  </h1>
                  {(curated?.blurb || data.name) && (
                    <p className="type-subheadline mt-2 text-ios-label-secondary">
                      {curated?.blurb || data.name}
                    </p>
                  )}
                  <p className="type-footnote mt-2 text-ios-label-secondary ltr-nums">
                    {tracks.length.toLocaleString("fa-IR")} آهنگ
                  </p>

                  <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
                    <GlassButton material="tinted" pull={false}
                      type="button"
                      disabled={tracks.length === 0}
                      onClick={() => usePlayer.getState().playQueue(tracks, 0)}
                      className="btn btn-filled disabled:pointer-events-none disabled:opacity-50"
                    >
                      <Play className="size-4 fill-current" strokeWidth={0} />
                      پخش
                    </GlassButton>
                    <GlassButton material="tinted" pull={false}
                      type="button"
                      disabled={tracks.length === 0}
                      onClick={() => {
                        usePlayer.getState().playQueue(tracks, 0);
                        usePlayer.getState().toggleShuffle();
                      }}
                      className="btn btn-gray disabled:pointer-events-none disabled:opacity-50"
                    >
                      <Shuffle className="size-4" strokeWidth={2} />
                      تصادفی
                    </GlassButton>
                    <GlassButton material="tinted" pull={false}
                      type="button"
                      disabled={tracks.length === 0}
                      onClick={() => {
                        usePlayer.getState().addTracks(tracks);
                        toast.success("به صف اضافه شد");
                      }}
                      className="btn btn-gray disabled:pointer-events-none disabled:opacity-50"
                      aria-label="افزودن به صف"
                    >
                      <ListMusic className="size-4" strokeWidth={2} />
                    </GlassButton>
                  </div>
                </div>
              </div>

              {tracks.length > 0 ? (
                <Section className="mt-6" title={`${tracks.length.toLocaleString("fa-IR")} آهنگ`}>
                  {tracks.map((t, i) => (
                    <TrackRow key={`${t.id}-${i}`} track={t} list={tracks} index={i} showIndex />
                  ))}
                </Section>
              ) : (
                <EmptyState
                  icon={ListMusic}
                  title="این فهرست آهنگی ندارد"
                  description="در حال حاضر آهنگی از این پلی‌لیست برنگشته است."
                />
              )}
            </div>
          )}
        </div>
      </Screen>
    </AppShell>
  );
}
