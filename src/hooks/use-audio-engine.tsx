import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePlayer } from "@/stores/player";
import { subscribePlayerSeek, updatePlayerClock } from "@/stores/player-clock";
import { useLibrary } from "@/stores/library";
import { getPicUrl, getStreamUrl, picKey } from "@/lib/gdmusic";
import { trackKey } from "@/lib/types";
import { toast } from "sonner";

/** Mount once at app root. Owns the single <audio> element. */
export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const track = usePlayer((s) => s.queue[s.index]);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const quality = usePlayer((s) => s.quality);
  const rate = usePlayer((s) => s.playbackRate);
  const sleepAt = usePlayer((s) => s.sleepAt);

  const pushHistory = useLibrary((s) => s.pushHistory);

  const trackId = track ? trackKey(track) : null;
  const isOffline = !!track?.srcUrl;

  const streamQ = useQuery({
    queryKey: ["stream", trackId, quality],
    enabled: !!track && !isOffline,
    staleTime: 5 * 60_000,
    retry: 2,
    queryFn: () => getStreamUrl(track!.source, track!.id, quality),
  });

  const picQ = useQuery({
    queryKey: picKey(track?.source ?? "", track?.pic_id ?? "", 500),
    enabled: !!track && !track.picUrl,
    staleTime: 30 * 60_000,
    queryFn: () => getPicUrl(track!.source, track!.pic_id, 500),
  });

  // Create audio element once
  useEffect(() => {
    const a = new Audio();
    a.preload = "auto";
    audioRef.current = a;
    const onTime = () => updatePlayerClock({ currentTime: a.currentTime });
    const onDur = () => updatePlayerClock({ duration: a.duration || 0 });
    const unsubscribeSeek = subscribePlayerSeek((time) => {
      try {
        const target = Number.isFinite(a.duration) ? Math.min(time, a.duration) : time;
        a.currentTime = target;
        updatePlayerClock({ currentTime: target });
        if (usePlayer.getState().isPlaying) void a.play().catch(() => {});
      } catch {
        // Metadata may not be ready yet; the next seek/timeupdate will reconcile.
      }
    });
    const onEnd = () => usePlayer.getState().next();
    const onPlay = () => usePlayer.setState({ isPlaying: true });
    const onPause = () => usePlayer.setState({ isPlaying: false });
    const onError = () => {
      usePlayer.setState({ isPlaying: false });
      const t = usePlayer.getState().queue[usePlayer.getState().index];
      if (t) toast.error("امکان پخش این آهنگ وجود ندارد", { description: t.name });
    };
    const onWaiting = () => usePlayer.setState({ isBuffering: true });
    const onPlaying = () => usePlayer.setState({ isBuffering: false });
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("durationchange", onDur);
    a.addEventListener("ended", onEnd);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    a.addEventListener("error", onError);
    a.addEventListener("waiting", onWaiting);
    a.addEventListener("playing", onPlaying);
    a.addEventListener("canplay", onPlaying);
    return () => {
      a.pause();
      a.src = "";
      unsubscribeSeek();
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("durationchange", onDur);
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
      a.removeEventListener("error", onError);
      a.removeEventListener("waiting", onWaiting);
      a.removeEventListener("playing", onPlaying);
      a.removeEventListener("canplay", onPlaying);
    };
  }, []);

  // Load source when stream changes. An offline track carries its own srcUrl.
  const resolvedUrl = track?.srcUrl ?? streamQ.data?.url ?? null;
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!resolvedUrl) {
      if (streamQ.isError && !isOffline) {
        usePlayer.setState({ isPlaying: false });
        toast.error("بارگذاری آهنگ ناموفق بود", { description: "کیفیت یا منبع دیگری را امتحان کن." });
      }
      return;
    }
    if (a.src !== resolvedUrl) {
      updatePlayerClock({ currentTime: 0, duration: 0 });
      a.src = resolvedUrl;
      a.load();
      if (isPlaying) a.play().catch(() => {});
    }
    if (track) pushHistory(track);
  }, [resolvedUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Play/pause
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) a.play().catch(() => {});
    else a.pause();
  }, [isPlaying]);

  useEffect(() => {
    const a = audioRef.current;
    if (a) a.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const a = audioRef.current;
    if (a) a.playbackRate = rate;
  }, [rate]);

  // Sleep timer: fires at the exact millisecond (setTimeout to the remaining
  // time instead of polling), pauses the <audio> element directly instead of
  // waiting for a React render, and re-checks when the tab wakes up, because
  // a suspended tab or a sleeping phone can delay timers.
  useEffect(() => {
    if (!sleepAt) return;
    let timeout = 0;

    const stop = () => {
      audioRef.current?.pause();
      usePlayer.setState({ isPlaying: false, sleepAt: null });
    };

    const arm = () => {
      window.clearTimeout(timeout);
      const left = sleepAt - Date.now();
      if (left <= 0) {
        stop();
        return;
      }
      // setTimeout overflows past ~24.8 days; clamp and re-arm when it fires.
      timeout = window.setTimeout(arm, Math.min(left, 2_147_000_000));
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") arm();
    };

    arm();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", arm);
    window.addEventListener("focus", arm);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", arm);
      window.removeEventListener("focus", arm);
    };
  }, [sleepAt]);

  // Media Session
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    if (!track) return;
    const art = track.picUrl ?? picQ.data;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.name,
      artist: track.artist.join(", "),
      album: track.album,
      artwork: art ? [{ src: art, sizes: "500x500", type: "image/jpeg" }] : [],
    });
    const ms = navigator.mediaSession;
    try {
      ms.setActionHandler("play", () => usePlayer.setState({ isPlaying: true }));
      ms.setActionHandler("pause", () => usePlayer.setState({ isPlaying: false }));
      ms.setActionHandler("previoustrack", () => usePlayer.getState().prev());
      ms.setActionHandler("nexttrack", () => usePlayer.getState().next());
      ms.setActionHandler("seekto", (e) => {
        if (typeof e.seekTime === "number") usePlayer.getState().seek(e.seekTime);
      });
    } catch {
      // Older browsers reject unknown actions; playback is unaffected.
    }
  }, [track?.id, picQ.data]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
