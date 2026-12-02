import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { GlassSelect } from "@/components/liquid-glass";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import {
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from "@/components/liquid-glass/glass-popover";
import { EmptyState } from "@/components/ios/EmptyState";
import { usePlayer } from "@/stores/player";
import { usePlayerClock } from "@/stores/player-clock";
import { useArtwork } from "@/hooks/use-artwork";
import { useLibrary } from "@/stores/library";
import {
  formatTime,
  getLyric,
  hasRealLyrics,
  isSameSong,
  lyricLookupQueries,
  searchTracks,
  QUALITIES,
} from "@/lib/gdmusic";
import { trackKey } from "@/lib/types";
import type { LyricLine, Quality } from "@/lib/types";
import {
  ChevronDown, Disc3, Download, Ellipsis, Heart, Library, ListMusic, Loader2,
  ListPlus, Mic2, Pause, Play, Plus, Repeat, Repeat1, Share2, Shuffle, Trash2,
  SkipBack, SkipForward, Timer, Music, Type,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { downloadTrack } from "@/lib/download";
import { queueRegistry } from "@/lib/ui-control";
import { shareTrack } from "@/lib/share-link";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { floatUp, iconPop } from "@/lib/design/motion-gsap";

export const Route = createFileRoute("/now-playing")({
  head: () => ({ meta: [{ title: "در حال پخش — muis" }] }),
  component: NowPlayingRoute,
});

function NowPlayingRoute() {
  return <NowPlayingOverlay />;
}

export function NowPlayingOverlay() {
  const router = useRouter();
  const track = usePlayer((s) => s.queue[s.index]);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const isBuffering = usePlayer((s) => s.isBuffering);
  const togglePlay = usePlayer((s) => s.togglePlay);
  const next = usePlayer((s) => s.next);
  const prev = usePlayer((s) => s.prev);
  const shuffle = usePlayer((s) => s.shuffle);
  const toggleShuffle = usePlayer((s) => s.toggleShuffle);
  const repeat = usePlayer((s) => s.repeat);
  const cycleRepeat = usePlayer((s) => s.cycleRepeat);
  const quality = usePlayer((s) => s.quality);
  const setQuality = usePlayer((s) => s.setQuality);
  const setExpanded = usePlayer((s) => s.setExpanded);

  const key = track ? trackKey(track) : "";
  const isFav = useLibrary((s) => s.isFavorite(key));
  const downloaded = useLibrary((s) => s.isDownloaded(key));
  const inLibrary = useLibrary((s) => s.inLibrary(key));
  const toggleFav = useLibrary((s) => s.toggleFavorite);
  const playlists = useLibrary((s) => s.playlists);
  const addToLibrary = useLibrary((s) => s.addToLibrary);
  const removeFromLibrary = useLibrary((s) => s.removeFromLibrary);
  const createPlaylist = useLibrary((s) => s.createPlaylist);
  const addToPlaylist = useLibrary((s) => s.addToPlaylist);
  const removeFromPlaylist = useLibrary((s) => s.removeFromPlaylist);
  const playNext = usePlayer((s) => s.playNext);
  const addToQueue = usePlayer((s) => s.addToQueue);

  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [sleepPopoverOpen, setSleepPopoverOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloadPending, setDownloadPending] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const minimize = () => setExpanded(false);

  const artwork = useArtwork(track, 800);

  const lyrics = useQuery({
    queryKey: ["lyric", key],
    enabled: !!track,
    staleTime: 60 * 60_000,
    queryFn: () => getLyric(track!.source, track!.lyric_id),
  });

  /**
   * Joox never returns a lyric sheet — measured 0/8 against NetEase's 8/8 for
   * the same songs — while both providers list the same track. So when the
   * track's own provider comes back empty, look the title up on NetEase and
   * take the first hit that actually has words. Costs one extra search, and
   * only for the tracks that would otherwise show nothing at all.
   */
  const needsFallback = !!track && !lyrics.isLoading && !hasRealLyrics(lyrics.data?.lines ?? []);
  const fallback = useQuery({
    queryKey: ["lyric-fallback", key],
    enabled: needsFallback,
    staleTime: 60 * 60_000,
    retry: false,
    queryFn: async () => {
      const blank = { lines: [], romanized: [], translated: [] };
      for (const q of lyricLookupQueries(track!)) {
        const hits = await searchTracks(q, { source: "netease", count: 5 });
        for (const hit of hits) {
          if (!isSameSong(track!, hit)) continue;
          const found = await getLyric("netease", hit.lyric_id);
          // A sheet of nothing but credits is not a rescue — keep looking.
          if (found.lines.length >= 3) return found;
        }
      }
      return blank;
    },
  });

  const shown = hasRealLyrics(lyrics.data?.lines ?? [])
    ? lyrics.data
    : (fallback.data ?? lyrics.data);

  const [showTranslation, setShowTranslation] = useState(true);
  const hasTranslation = (shown?.translated.length ?? 0) > 0;

  if (!track) {
    return (
      <div className="fixed inset-0 z-[80] grid h-dvh place-items-center bg-background px-6">
        <EmptyState
          icon={Music}
          title="در حال حاضر چیزی پخش نمی‌شود"
          description="یک آهنگ از جستجو یا کتابخانه انتخاب کنید تا اینجا پخش شود."
          className="py-24"
          action={
            <button
              type="button"
              onClick={() => router.navigate({ to: "/explore" })}
              className="btn btn-filled"
            >
              رفتن به جستجو
            </button>
          }
        />
      </div>
    );
  }

  const art = artwork;

  // Rejects rather than resolving false: LoadingButton shows "کپی شد" only
  // after the action resolves, so a refused clipboard has to take the failure
  // path or the button would confirm a copy that never happened.
  const share = async () => {
    if (!(await shareTrack(track))) throw new Error("clipboard refused");
    toast.success("لینک آهنگ کپی شد", {
      description: `${track.title} · ${track.artist.join("، ")}`,
      duration: 2600,
    });
  };

  return (
    <motion.div
      className="fixed inset-0 z-[80] isolate h-dvh overflow-hidden bg-background"
      initial={{ y: "100%", opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: "100%", opacity: 0 }}
      transition={{ type: "spring", stiffness: 280, damping: 30, mass: 0.85 }}
    >
      <div className="now-playing-screen relative h-full min-h-0 overflow-hidden text-foreground">
        {/* Keep the player background consistent with the rest of the app. */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              "radial-gradient(120% 60% at 50% -10%, oklch(0.45 0.17 245 / 0.16), transparent 70%), var(--color-background)",
          }}
        />

        <div className="now-playing-layout mx-auto flex h-full min-h-0 max-w-lg flex-col px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[max(env(safe-area-inset-top),0.4rem)]">
          {/* Two independent controls: the song menu on the reading edge, the
              collapse chevron at the other end. */}
          <header className="flex items-center justify-between">
            <div className="relative flex items-center gap-1">
              <GlassMenu open={menuOpen} onOpenChange={setMenuOpen}>
                <GlassMenuTrigger aria-label="امکانات آهنگ" className="!h-11 !w-11 !px-0">
                  <Ellipsis className="size-5" strokeWidth={2} />
                </GlassMenuTrigger>
                {menuOpen && <GlassMenuContent align="start" side="bottom" className="w-64">
                  <GlassMenuItem onSelect={() => setLyricsOpen(true)}>
                    <Type /> متن ترانه
                  </GlassMenuItem>
                  <GlassMenuItem onSelect={() => queueRegistry.openAll()}>
                    <ListMusic /> صف پخش
                  </GlassMenuItem>
                  {track.album && (
                    <GlassMenuItem onSelect={() => void router.navigate({ to: "/album/$name", params: { name: track.album! } })}>
                      <Disc3 /> رفتن به آلبوم
                    </GlassMenuItem>
                  )}
                  {track.artist[0] && (
                    <GlassMenuItem onSelect={() => void router.navigate({ to: "/artist/$name", params: { name: track.artist[0] } })}>
                      <Mic2 /> صفحه خواننده
                    </GlassMenuItem>
                  )}
                  <GlassMenuSeparator />
                  <GlassMenuItem onSelect={() => playNext(track)}>
                    <ListPlus /> پخش بعدی
                  </GlassMenuItem>
                  <GlassMenuItem onSelect={() => addToQueue(track)}>
                    <ListMusic /> افزودن به صف
                  </GlassMenuItem>
                  <GlassMenuItem onSelect={() => setPlaylistOpen(true)}>
                    <Plus /> افزودن به پلی‌لیست
                  </GlassMenuItem>
                  <GlassMenuItem onSelect={() => {
                    if (inLibrary) removeFromLibrary(key);
                    else { addToLibrary(track); toast.success("به کتابخانه اضافه شد"); }
                  }}>
                    <Library /> {inLibrary ? "حذف از کتابخانه" : "افزودن به کتابخانه"}
                  </GlassMenuItem>
                  <GlassMenuSeparator />
                  <div className="px-2 py-2">
                    <button
                      type="button"
                      className="btn-tinted flex h-11 w-full items-center justify-center gap-2 rounded-xl transition-transform active:scale-[0.99]"
                      disabled={downloaded || downloadPending}
                      aria-busy={downloadPending}
                      onClick={async () => {
                        setDownloadPending(true);
                        try {
                          await downloadTrack(track, quality);
                          const id = track.source + ":" + track.id + ":" + quality;
                          const saved = useLibrary.getState().downloads.find((item) => item.id === id);
                          if (saved?.status !== "done") {
                            throw new Error("Offline download did not complete");
                          }
                        } catch {
                          toast.error("دانلود ناموفق بود", {
                            description: "فضای ذخیره‌سازی یا اتصال را بررسی کن.",
                          });
                        } finally {
                          setDownloadPending(false);
                        }
                      }}
                    >
                      <Download className="size-4" />
                      {downloaded ? "دانلود شده" : downloadPending ? "در حال دانلود…" : "دانلود برای پخش آفلاین"}
                    </button>
                  </div>
                  <div className="px-2 py-2">
                    <GlassSelect
                      label="کیفیت صدا"
                      value={String(quality)}
                      onValueChange={(value) => {
                        if (value) setQuality(Number(value) as Quality);
                      }}
                      options={QUALITIES.map((option) => ({
                        value: String(option.br),
                        label: option.label,
                      }))}
                      className="w-full"
                    />
                  </div>
                  <GlassMenuSeparator />
                  <GlassMenuItem onSelect={() => void share().catch(() => toast.error("اشتراک‌گذاری انجام نشد", {
                    description: "دوباره تلاش کن یا دسترسی کپی لینک را بررسی کن.",
                    duration: 3200,
                  }))}>
                    <Share2 /> اشتراک‌گذاری آهنگ
                  </GlassMenuItem>
                </GlassMenuContent>}
              </GlassMenu>
              <GlassPopover open={sleepPopoverOpen} onOpenChange={setSleepPopoverOpen}>
                <GlassPopoverTrigger aria-label="تایمر خاموش شدن موسیقی" className="!h-11 !w-11 !px-0">
                  <Timer className="size-5" strokeWidth={2} />
                </GlassPopoverTrigger>
                {sleepPopoverOpen && <GlassPopoverContent over="edge" side="bottom" align="start" className="w-[min(21rem,calc(100vw-2rem))] max-w-[calc(100vw-1rem)] p-4">
                  <GlassPopoverTitle>تایمر خاموش شدن موسیقی</GlassPopoverTitle>
                  <SleepSection onDone={() => setSleepPopoverOpen(false)} />
                </GlassPopoverContent>}
              </GlassPopover>
              <button
                type="button"
                onClick={minimize}
                className="btn-gray grid size-11 place-items-center rounded-full transition-transform active:scale-95"
                aria-label="بستن صفحه پخش"
              >
                <ChevronDown className="size-5" strokeWidth={2.2} />
              </button>
            </div>

            <button
              type="button"
              className="btn-tinted grid size-11 place-items-center rounded-full transition-transform active:scale-95"
              aria-label="اشتراک‌گذاری آهنگ"
              onClick={() => void share().catch(() => toast.error("اشتراک‌گذاری انجام نشد", {
                description: "دوباره تلاش کن یا دسترسی کپی لینک را بررسی کن.",
                duration: 3200,
              }))}
            >
              <Share2 className="size-5" strokeWidth={2} />
            </button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col justify-center gap-0 overflow-hidden pt-5 pb-8">
            {/* Cover */}
            <motion.div
              key={key}
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 26 }}
              className="mx-auto w-full max-w-sm min-h-0 shrink-0"
            >
              <motion.div
                layoutId={`artwork-${key}`}
                className="relative aspect-square max-h-[min(30dvh,calc(100vw-3rem))] w-full overflow-hidden rounded-sheet shadow-2xl shadow-black/60"
              >
                {art ? (
                  <img
                    src={art}
                    alt={track.name}
                    decoding="async"
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="skeleton size-full" />
                )}
                {isBuffering && (
                  <div className="absolute inset-0 grid place-items-center bg-black/30">
                    <Loader2 className="size-8 animate-spin" />
                  </div>
                )}
              </motion.div>
            </motion.div>

            {/* Track details stay on the left; the favorite action sits opposite on the right. */}
            <div className="mt-5 flex shrink-0 items-center justify-between gap-4" dir="ltr">
              <div className="min-w-0 flex-1 text-left">
                <h1 className="type-title-2 truncate">{track.name}</h1>
                <div className="mt-0.5 flex min-w-0 flex-wrap justify-start gap-x-2">
                  {track.artist.map((a) => (
                    <Link
                      key={a}
                      to="/artist/$name"
                      params={{ name: a }}
                      className="max-w-full truncate text-sm text-muted-foreground transition hover:text-primary"
                    >
                      {a}
                    </Link>
                  ))}
                </div>
              </div>
              <div className="shrink-0">
                <button
                  type="button"
                  className={cn("btn-tinted grid size-11 place-items-center rounded-full transition-transform active:scale-95", isFav && "text-ios-tint")}
                  aria-label={isFav ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
                  aria-pressed={isFav}
                  onClick={(event) => {
                    if (!isFav) {
                      floatUp(event.currentTarget, "به علاقه‌مندی‌ها اضافه شد");
                      iconPop(event.currentTarget);
                    }
                    toggleFav(track);
                  }}
                >
                  <Heart className={cn("size-5", isFav && "fill-current")} strokeWidth={1.9} />
                </button>
              </div>
            </div>

            {/* Keep playback-clock subscriptions inside this small leaf. */}
            <PlaybackProgress />
          </div>

          {/* Transport — Liquid Glass controls, with the primary play action visually dominant. */}
          <div className="now-playing-transport mx-auto mt-3 flex w-full max-w-md shrink-0 flex-nowrap items-center justify-between gap-1">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-pressed={shuffle}
              className={cn("btn-tinted grid size-11 shrink-0 place-items-center rounded-full transition-transform active:scale-95", shuffle ? "text-ios-tint" : "text-ios-label-secondary")}
              aria-label="پخش تصادفی"
            >
              <Shuffle className="size-5" />
            </button>
            <button
              type="button"
              onClick={prev}
              className="btn-tinted grid size-12 shrink-0 place-items-center rounded-full transition-transform active:scale-95"
              aria-label="قبلی"
            >
              <SkipBack className="size-7" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="btn-filled grid size-16 shrink-0 place-items-center rounded-full shadow-xl shadow-black/30 transition-transform active:scale-95"
              aria-label={isPlaying ? "توقف" : "پخش"}
            >
              {isPlaying ? (
                <Pause className="size-7 fill-current" strokeWidth={0} />
              ) : (
                <Play className="size-7 translate-x-px fill-current" strokeWidth={0} />
              )}
            </button>
            <button
              type="button"
              onClick={next}
              className="btn-tinted grid size-12 shrink-0 place-items-center rounded-full transition-transform active:scale-95"
              aria-label="بعدی"
            >
              <SkipForward className="size-7" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-pressed={repeat !== "off"}
              className={cn("btn-tinted grid size-11 shrink-0 place-items-center rounded-full transition-transform active:scale-95", repeat !== "off" ? "text-ios-tint" : "text-ios-label-secondary")}
              aria-label="تکرار"
            >
              {repeat === "one" ? <Repeat1 className="size-5" /> : <Repeat className="size-5" />}
            </button>
          </div>
          </div>
        </div>
      </div>

      <Dialog open={playlistOpen} onOpenChange={setPlaylistOpen}>
        <DialogContent className="muis-player-playlist-dialog material-thick max-h-[80svh] gap-3 overflow-y-auto rounded-sheet p-5">
          <DialogHeader><DialogTitle className="type-title-3">افزودن به پلی‌لیست</DialogTitle></DialogHeader>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {playlists.map((playlist) => {
              const exists = playlist.trackKeys.includes(key);
              return (
                <button key={playlist.id} type="button"
                  onClick={() => {
                    if (exists) {
                      removeFromPlaylist(playlist.id, key);
                      toast.success(`از «${playlist.name}» حذف شد`);
                    } else {
                      addToPlaylist(playlist.id, track);
                      toast.success(`به «${playlist.name}» اضافه شد`);
                    }
                    setPlaylistOpen(false);
                  }}
                  className="btn-gray flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start transition hover:bg-ios-fill">
                  {exists ? (
                    <Trash2 className="size-5 shrink-0 text-destructive" />
                  ) : (
                    <ListMusic className="size-5 shrink-0 text-ios-tint" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm">{playlist.name}</span>
                  <span className={cn("text-xs", exists ? "text-destructive" : "text-ios-tint")}>
                    {exists ? "حذف آهنگ" : "افزودن"}
                  </span>
                </button>
              );
            })}
            {playlists.length === 0 && <p className="py-3 text-center text-sm text-muted-foreground">هنوز پلی‌لیستی نساخته‌اید.</p>}
          </div>
          <div className="flex gap-2">
            <input value={newPlaylistName} onChange={(event) => setNewPlaylistName(event.target.value)}
              placeholder="نام پلی‌لیست جدید" className="min-w-0 flex-1 rounded-xl border border-ios-separator bg-ios-fill/50 px-3 py-2 text-sm outline-none focus:border-ios-tint" />
            <button type="button" disabled={!newPlaylistName.trim()}
              onClick={() => { const created = createPlaylist(newPlaylistName.trim()); addToPlaylist(created.id, track); setNewPlaylistName(""); setPlaylistOpen(false); toast.success(`به «${created.name}» اضافه شد`); }}
              className="rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40">ساخت</button>
          </div>
        </DialogContent>
      </Dialog>

            {/* Lyrics, in their own dialog so the main screen stays clear. */}
      <Dialog open={lyricsOpen} onOpenChange={setLyricsOpen}>
        <DialogContent className="material-thick max-h-[85svh] gap-3 overflow-y-auto rounded-sheet p-5">
          <DialogHeader>
            <DialogTitle className="type-title-3">متن ترانه</DialogTitle>
          </DialogHeader>
          {hasTranslation && (
            <div className="flex justify-center">
              <button
                onClick={() => setShowTranslation((v) => !v)}
                aria-pressed={showTranslation}
                className={cn(
                  "glass rounded-full px-3.5 py-1.5 text-xs transition",
                  showTranslation ? "text-primary" : "text-muted-foreground",
                )}
              >
                {showTranslation ? "ترجمه روشن" : "ترجمه خاموش"}
              </button>
            </div>
          )}
          <Lyrics
            lines={shown?.lines ?? []}
            loading={lyrics.isLoading || (needsFallback && fallback.isFetching)}
            showSecondLine={showTranslation && hasTranslation}
          />
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

/** Playback clock and seeking are isolated from the full-screen player tree. */
function PlaybackProgress() {
  const currentTime = usePlayerClock((clock) => clock.currentTime);
  const duration = usePlayerClock((clock) => clock.duration);
  const seek = usePlayer((s) => s.seek);
  const [previewTime, setPreviewTime] = useState<number | null>(null);
  const displayedTime = previewTime ?? currentTime;
  const remaining = Math.max(0, (duration || 0) - displayedTime);

  return (
    <div className="mt-5">
      <Waveform current={displayedTime} duration={duration} />
      <Slider
        value={[Math.min(displayedTime, duration || 0)]}
        max={Math.max(duration || 0, 1)}
        step={0.5}
        onValueChange={(value) => setPreviewTime(value[0])}
        onValueCommit={(value) => {
          seek(value[0]);
          setPreviewTime(null);
        }}
        className="mt-2"
        aria-label="موقعیت پخش"
      />
      <div className="type-footnote mt-1 flex justify-between tabular-nums text-ios-label-secondary ltr-nums">
        <span>{formatTime(displayedTime)}</span>
        <span>-{formatTime(remaining)}</span>
      </div>
    </div>
  );
}

/** Draw the waveform into one canvas instead of reconciling 64 DOM bars. */
const WAVEFORM_BARS = Array.from({ length: 64 }, (_, i) => 0.3 + Math.abs(Math.sin(i * 1.7 + 3)) * 0.7);

function Waveform({ current, duration }: { current: number; duration: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(0);
  const drawRef = useRef<(() => void) | null>(null);
  progressRef.current = duration > 0 ? Math.max(0, Math.min(1, current / duration)) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const width = Math.max(1, Math.round(rect.width * ratio));
      const height = Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const context = canvas.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, width, height);
      const gap = 2 * ratio;
      const barWidth = Math.max(1, (width - gap * (WAVEFORM_BARS.length - 1)) / WAVEFORM_BARS.length);
      const activeColor = getComputedStyle(canvas).color || "#888";

      WAVEFORM_BARS.forEach((value, index) => {
        const barHeight = Math.max(2 * ratio, height * value);
        const x = index * (barWidth + gap);
        const y = (height - barHeight) / 2;
        const filled = (WAVEFORM_BARS.length - 1 - index) / WAVEFORM_BARS.length <= progressRef.current;
        context.fillStyle = filled ? activeColor : "rgba(128, 128, 128, 0.28)";
        context.fillRect(x, y, barWidth, barHeight);
      });
    };

    drawRef.current = draw;
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => {
      observer.disconnect();
      drawRef.current = null;
    };
  }, []);

  useEffect(() => {
    drawRef.current?.();
  }, [current, duration]);

  return <canvas ref={canvasRef} className="block h-10 w-full text-ios-tint" aria-hidden="true" />;
}

function Lyrics({
  lines,
  loading,
  showSecondLine = false,
}: {
  lines: LyricLine[];
  loading: boolean;
  showSecondLine?: boolean;
}) {
  const current = usePlayerClock((clock) => clock.currentTime);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeIdx = useMemo(() => {
    let low = 0;
    let high = lines.length - 1;
    let active = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (lines[middle].time <= current) {
        active = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return active;
  }, [lines, current]);

  useEffect(() => {
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-lrc="${activeIdx}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeIdx]);

  if (loading) return <div className="skeleton h-40 w-full rounded-card" />;
  if (!lines.length) {
    return (
      <div className="type-subheadline rounded-card border border-ios-separator bg-ios-surface/70 p-6 text-center text-ios-label-secondary backdrop-blur-2xl">
        متنی برای این آهنگ پیدا نشد.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="no-scrollbar max-h-[55svh] space-y-3 overflow-y-auto pb-6 pt-4 text-center"
    >
      {lines.map((l, i) => (
        <div key={`${i}-${l.time}`} data-lrc={i} className="px-2 transition-all">
          <p
            className={cn(
              "leading-relaxed",
              i === activeIdx ? "text-lg font-bold text-foreground" : "text-muted-foreground/60",
            )}
          >
            {l.text}
          </p>
          {showSecondLine && l.text2 && (
            <p
              className={cn(
                "mt-0.5 text-sm leading-relaxed",
                i === activeIdx ? "text-muted-foreground" : "text-muted-foreground/40",
              )}
            >
              {l.text2}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

/** Sleep timer, inline in the song sheet — no drawer inside a drawer. */
function SleepSection({ onDone }: { onDone: () => void }) {
  const sleepAt = usePlayer((s) => s.sleepAt);
  const setSleep = usePlayer((s) => s.setSleepMinutes);
  const [now, setNow] = useState(() => Date.now());
  const remainingSeconds = sleepAt ? Math.max(0, Math.ceil((sleepAt - now) / 1000)) : 0;
  const [seconds, setSeconds] = useState(() => remainingSeconds || 300);

  // Keep the countdown fresh without tying slider state to every timer tick.
  useEffect(() => {
    if (!sleepAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [sleepAt]);

  // When an existing timer is opened, initialize the slider once for that timer.
  useEffect(() => {
    if (sleepAt) setSeconds(Math.max(1, Math.min(3600, Math.ceil((sleepAt - Date.now()) / 1000))));
  }, [sleepAt]);

  const formatSleepDuration = (totalSeconds: number) => {
    const safeSeconds = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(safeSeconds / 60);
    const rest = safeSeconds % 60;
    if (minutes === 0) return `${rest} ثانیه`;
    if (rest === 0) return `${minutes} دقیقه`;
    return `${minutes} دقیقه و ${rest} ثانیه`;
  };
  const durationText = (value: number) => (
    <span dir="rtl" style={{ unicodeBidi: "isolate", display: "inline-block" }}>
      {formatSleepDuration(value)}
    </span>
  );
  const applyTimer = (value: number) => {
    const safeValue = Math.max(1, Math.min(3600, Math.round(value)));
    setSeconds(safeValue);
    setSleep(safeValue / 60);
    toast.success(`تایمر خواب روی ${formatSleepDuration(safeValue)} تنظیم شد`);
  };

  return (
    <div className="px-1 py-2">
      {sleepAt && (
        <p className="type-footnote mb-3 flex items-center gap-1.5 text-ios-label-secondary">
          <Timer className="size-3.5" /> {durationText(remainingSeconds)} مانده
        </p>
      )}
      <div className="glass rounded-2xl p-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-xs text-ios-label-secondary">مدت زمان</span>
          <span className="text-sm font-semibold">{durationText(seconds)}</span>
        </div>
        <Slider
          value={[seconds]}
          min={1}
          max={3600}
          step={1}
          onValueChange={(value) => setSeconds(value[0])}
          onValueCommit={(value) => applyTimer(value[0])}
          aria-label="مدت تایمر خواب بر حسب ثانیه"
        />
        <div className="mt-2 flex justify-between text-[11px] text-ios-label-tertiary">
          <span dir="rtl" style={{ unicodeBidi: "isolate" }}>
            ۱ ثانیه
          </span>
          <span dir="rtl" style={{ unicodeBidi: "isolate" }}>
            ۱ ساعت
          </span>
        </div>
        <div className="mt-3 flex justify-center">
          <div role="group" aria-label="مدت تایمر خواب" className="flex max-w-full items-center gap-1 rounded-xl bg-ios-fill p-1">
            <button type="button" className="btn-gray rounded-lg px-3 py-2 text-xs" onClick={() => { applyTimer(300); onDone(); }}>۵ دقیقه</button>
            <button type="button" className="btn-gray rounded-lg px-3 py-2 text-xs" onClick={() => { applyTimer(900); onDone(); }}>۱۵ دقیقه</button>
            <button type="button" className="btn-gray rounded-lg px-3 py-2 text-xs" onClick={() => { applyTimer(1800); onDone(); }}>۳۰ دقیقه</button>
            <button type="button" className="btn-gray rounded-lg px-3 py-2 text-xs" onClick={() => { applyTimer(3600); onDone(); }}>۱ ساعت</button>
          </div>
        </div>
        {sleepAt && (
          <button
            onClick={() => {
              setSleep(null);
              setSeconds(300);
              onDone();
            }}
            className="mt-2 w-full rounded-xl py-2 text-sm text-destructive"
          >
            لغو تایمر
          </button>
        )}
      </div>
    </div>
  );
}
