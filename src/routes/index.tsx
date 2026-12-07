import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  Download,
  Headphones,
  Heart,
  LibraryBig,
  Mic2,
  Play,
  Radio,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

import "@/home-motion.css";

import { AppShell } from "@/components/layout/AppShell";
import { SceneStage } from "@/components/home/SceneStage";
import { QuickLinks } from "@/components/home/QuickLinks";
import { ResumeCard } from "@/components/home/ResumeCard";
import { PlaylistCard } from "@/components/music/PlaylistCard";
import { TrackThumb } from "@/components/search/Rails";
import { useLenis } from "@/hooks/use-lenis";
import { useMounted } from "@/hooks/use-mounted";
import { FEATURED_PLAYLISTS } from "@/lib/featured";
import { HOME_CONFIG as C } from "@/lib/home-config";
import { useLibrary } from "@/stores/library";
import { usePlayer } from "@/stores/player";
import { trackKey } from "@/lib/types";
import type { Track } from "@/lib/types";

export const Route = createFileRoute("/")({ component: Home });

/**
 * Home as one scroll-driven story: a hero with two glass crystals and a
 * suspended ring, an overview index, then the real shelves of the app —
 * continue, recent, favourites, playlists, library — as numbered chapters.
 * The 3D stage is one pinned layer; every movement is a function of scroll.
 * All copy and colours come from `@/lib/home-config`.
 */
function Home() {
  return (
    <AppShell>
      <HomeExperience />
    </AppShell>
  );
}

type ChapterId = keyof typeof C.chapters;

function scrollToId(id: string, reduce: boolean) {
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

const fa = (n: number) => n.toLocaleString("fa-IR");

const easeOut = [0.2, 0.8, 0.2, 1] as const;

function HomeExperience() {
  const reduce = !!useReducedMotion();
  useLenis(!reduce);
  const [quality, setQuality] = useState<"high" | "low">("high");
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const compactTouch = window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 700;
    if ((nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4 || compactTouch) setQuality("low");
    let raf = 0;
    let started = 0;
    let previous = 0;
    let frames = 0;
    let elapsed = 0;
    let sampling = false;
    const sample = (now: number) => {
      if (!started) started = now;
      if (previous) { elapsed += now - previous; frames += 1; }
      previous = now;
      if (now - started < 1500) raf = requestAnimationFrame(sample);
      else { sampling = false; if (frames > 10 && elapsed / frames > 24) setQuality("low"); }
    };
    const onScroll = () => {
      if (sampling) return;
      sampling = true; started = 0; previous = 0; frames = 0; elapsed = 0;
      raf = requestAnimationFrame(sample);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  const mounted = useMounted();
  const current = usePlayer((state) => state.queue[state.index]);
  const history = useLibrary((state) => state.history);
  const favorites = useLibrary((state) => state.favorites);
  const library = useLibrary((state) => state.library);
  const tracksById = useLibrary((state) => state.tracksById);

  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: Track[] = [];
    for (const entry of history) {
      if (seen.has(entry.key)) continue;
      const track = tracksById[entry.key];
      if (!track) continue;
      seen.add(entry.key);
      out.push(track);
      if (out.length >= 10) break;
    }
    return out;
  }, [history, tracksById]);

  const liked = useMemo(
    () => favorites.map((key) => tracksById[key]).filter((t): t is Track => Boolean(t)),
    [favorites, tracksById],
  );

  const resumeTrack: Track | undefined =
    current ?? (() => {
      const latest = history.find((entry) => tracksById[entry.key]);
      return latest ? tracksById[latest.key] : undefined;
    })();

  // Library state is client-only; before mount only the always-present chapters
  // render, so server and client markup agree.
  const chapters = useMemo(() => {
    const list: { id: ChapterId; meta?: string }[] = [];
    if (mounted && resumeTrack) list.push({ id: "resume", meta: resumeTrack.name });
    if (mounted && recent.length) list.push({ id: "recent", meta: `${fa(recent.length)} ${C.units.songs}` });
    if (mounted && liked.length) list.push({ id: "favorites", meta: `${fa(liked.length)} ${C.units.songs}` });
    list.push({ id: "playlists", meta: `${fa(FEATURED_PLAYLISTS.length)} ${C.units.playlists}` });
    list.push({
      id: "library",
      meta: mounted ? `${fa(library.length)} ${C.units.songs}` : undefined,
    });
    return list;
  }, [mounted, resumeTrack, recent.length, liked.length, library.length]);

  const anchorIds = useMemo(
    () => ["wm-hero", "wm-overview", ...chapters.map((c) => `wm-${c.id}`), "wm-fast-paths", "wm-end"],
    [chapters],
  );

  const pageStyle = {
    "--wm-lime": C.accents.lime,
    "--wm-lav-l": C.accents.lavender,
    "--wm-lav-d": C.accents.lavenderDark,
  } as CSSProperties;

  return (
    <div className={`wm-page${reduce ? " wm-reduced" : ""}`} data-quality={quality} style={pageStyle}>
      <SceneStage anchorIds={anchorIds} reduce={reduce} quality={quality} />
      <MotionSignals reduce={reduce} />
      <EdgeRail chapters={chapters} reduce={reduce} />
      <Hero reduce={reduce} onOverview={() => scrollToId("wm-overview", reduce)} />
      <SoundTicker reduce={reduce} />

      <ChapterSection id="wm-overview" no="—" en={C.overview.en} title={C.overview.title} reduce={reduce}>
        <OverviewIntro reduce={reduce} />
        <ol className="wm-ov">
          {chapters.map((chapter, index) => (
            <li key={chapter.id}>
              <button
                type="button"
                className="wm-ov-row"
                onClick={() => scrollToId(`wm-${chapter.id}`, reduce)}
              >
                <span className="wm-ov-no">{String(index + 1).padStart(2, "0")}</span>
                <span className="wm-ov-title">{C.chapters[chapter.id].title}</span>
                <span className="wm-ov-meta">{chapter.meta}</span>
                <ArrowLeft className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
        <SonicSystem reduce={reduce} />
      </ChapterSection>

      {chapters.map((chapter, index) => (
        <ChapterSection
          key={chapter.id}
          id={`wm-${chapter.id}`}
          no={String(index + 1).padStart(2, "0")}
          en={C.chapters[chapter.id].en}
          title={C.chapters[chapter.id].title}
          reduce={reduce}
          action={
            chapter.id === "favorites" ? (
              <Link to="/favorites" className="wm-link">
                همه <ArrowLeft className="size-4" aria-hidden />
              </Link>
            ) : undefined
          }
        >
          {chapter.id === "resume" && (
            <div className="wm-resume">
              <ResumeCard />
            </div>
          )}
          {chapter.id === "recent" && <TrackShelf tracks={recent} />}
          {chapter.id === "favorites" && <TrackShelf tracks={liked.slice(0, 9)} />}
          {chapter.id === "playlists" && (
            <Shelf>
              {FEATURED_PLAYLISTS.map((playlist) => (
                <PlaylistCard key={playlist.id} playlist={playlist} className="w-52 shrink-0" />
              ))}
            </Shelf>
          )}
          {chapter.id === "library" && (
            <div className="wm-library">
              <QuickLinks />
            </div>
          )}
        </ChapterSection>
      ))}

      <FastPaths reduce={reduce} />

      <section id="wm-end" className="wm-end" aria-label={C.ending.title}>
        <p className="wm-end-title">{C.ending.title}</p>
        <button type="button" className="wm-cta" onClick={() => scrollToId("wm-hero", reduce)}>
          {C.nav.top} <ArrowUp className="size-4" aria-hidden />
        </button>
      </section>
    </div>
  );
}

/* ── Hero ─────────────────────────────────────────────────────────────── */

function Hero({ reduce, onOverview }: { reduce: boolean; onOverview: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 70]);
  const opacity = useTransform(scrollYProgress, [0, 0.7, 1], [1, 1, 0.1]);
  const rise = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { y: "115%" },
          animate: { y: 0 },
          transition: { duration: 0.9, delay, ease: easeOut },
        };
  const words = [...C.title.line1, ...C.title.line2];
  const lastWord = words[words.length - 1];

  return (
    <section id="wm-hero" ref={ref} className="wm-hero" aria-label={C.brand}>
      <div className="wm-topbar">
        <span className="wm-brand">
          <i className="wm-dot" /> {C.brand}
        </span>
        <span className="wm-topbar-actions">
          <button type="button" className="wm-pill" onClick={onOverview}>
            {C.nav.overview}
          </button>
          <Link to="/account" className="wm-pill">
            {C.nav.account}
          </Link>
        </span>
      </div>

      <motion.div className="wm-hero-main" style={reduce ? undefined : { y, opacity }}>
        <span className="wm-kicker">{C.kicker}</span>
        <h1 className="wm-title">
          {[C.title.line1, C.title.line2].map((line, li) => (
            <span className="wm-line" key={li}>
              {line.map((word, wi) => {
                const delay = 0.05 + (li * 2 + wi) * 0.12;
                return (
                  <span key={word}>
                    <span className="word">
                      <motion.span
                        className={`word-in${word === lastWord ? " wm-hl" : ""}`}
                        {...rise(delay)}
                      >
                        {word}
                      </motion.span>
                    </span>{" "}
                  </span>
                );
              })}
            </span>
          ))}
        </h1>
        <motion.p
          className="wm-hero-copy"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.52, ease: easeOut }}
        >
          {C.heroCopy}
        </motion.p>
        <motion.div
          className="wm-hero-actions"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.66, ease: easeOut }}
        >
          <Link to="/explore" className="wm-primary-action">
            <Search className="size-4" aria-hidden /> {C.ctas.primary}
          </Link>
          <Link to="/library" className="wm-secondary-action">
            <LibraryBig className="size-4" aria-hidden /> {C.ctas.secondary}
          </Link>
          <button type="button" className="wm-secondary-action" onClick={onOverview}>
            <Sparkles className="size-4" aria-hidden /> {C.ctas.overview}
          </button>
        </motion.div>
        <motion.div
          className="wm-hero-panel"
          initial={reduce ? false : { opacity: 0, scale: 0.94, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.82, ease: easeOut }}
        >
          {C.metrics.map((metric) => (
            <span key={metric.label}>
              <b>{metric.value}</b>
              <small>{metric.label}</small>
            </span>
          ))}
        </motion.div>
        {reduce && <p className="wm-note">{C.reducedMotionNote}</p>}
      </motion.div>

      <div className="wm-hero-foot">
        <span className="wm-index">
          <b>00</b> LISTEN / REPEAT
        </span>
        <button type="button" className="wm-cue" onClick={onOverview}>
          {C.nav.scroll} <ChevronDown className="size-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}

function MotionSignals({ reduce }: { reduce: boolean }) {
  return (
    <div className={`wm-signals${reduce ? " is-static" : ""}`} aria-hidden>
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          style={{
            "--x": `${8 + ((i * 13) % 86)}%`,
            "--y": `${7 + ((i * 17) % 78)}%`,
            "--d": `${2.8 + (i % 5) * 0.45}s`,
            "--delay": `${i * -0.32}s`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

function SoundTicker({ reduce }: { reduce: boolean }) {
  const chips = [...C.genres, ...C.genres];
  return (
    <section className={`wm-ticker-wrap${reduce ? " is-static" : ""}`} aria-label="حال‌وهواهای موسیقی">
      <div className="wm-ticker-fade" aria-hidden />
      <div className="wm-ticker-track">
        {chips.map((chip, index) => (
          <span key={`${chip}-${index}`} className="wm-ticker-chip">
            {chip}
          </span>
        ))}
      </div>
    </section>
  );
}

function OverviewIntro({ reduce }: { reduce: boolean }) {
  return (
    <motion.div
      className="wm-overview-lead"
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.45 }}
      transition={{ duration: 0.7, ease: easeOut }}
    >
      <p>{C.overview.copy}</p>
      <div className="wm-overview-stats" aria-label="آمار صفحه اصلی">
        {C.metrics.map((metric) => (
          <span key={metric.label}>
            <b>{metric.value}</b>
            <small>{metric.label}</small>
          </span>
        ))}
      </div>
    </motion.div>
  );
}

function SonicSystem({ reduce }: { reduce: boolean }) {
  const icons = [Headphones, LibraryBig, Download, Radio];
  return (
    <div className="wm-system-grid" aria-label="اجزای صفحه اصلی">
      {C.systemCards.map((card, index) => {
        const Icon = icons[index] ?? Headphones;
        return (
          <motion.article
            key={card.no}
            className="wm-system-card"
            initial={reduce ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.28 }}
            transition={{ duration: 0.65, delay: index * 0.08, ease: easeOut }}
          >
            <span className="wm-system-no">{card.no}</span>
            <span className="wm-system-icon" aria-hidden>
              <Icon className="size-5" />
            </span>
            <span className="wm-system-en">{card.en}</span>
            <h3>{card.title}</h3>
            <p>{card.body}</p>
          </motion.article>
        );
      })}
    </div>
  );
}

function FastPaths({ reduce }: { reduce: boolean }) {
  const icons = [Search, Heart, Mic2];
  return (
    <section id="wm-fast-paths" className="wm-fast" aria-labelledby="wm-fast-title">
      <motion.div
        className="wm-fast-head"
        initial={reduce ? false : { opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.7, ease: easeOut }}
      >
        <span className="wm-kicker">{C.closing.eyebrow}</span>
        <h2 id="wm-fast-title">{C.closing.title}</h2>
        <p>{C.closing.body}</p>
      </motion.div>
      <div className="wm-fast-grid">
        {C.closing.cards.map((card, index) => {
          const Icon = icons[index] ?? Search;
          return (
            <motion.article
              key={card.title}
              className="wm-fast-card"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.65, delay: index * 0.08, ease: easeOut }}
            >
              <span className="wm-fast-icon" aria-hidden>
                <Icon className="size-5" />
              </span>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
              <Link to={card.to} className="wm-fast-link">
                {card.action} <ArrowLeft className="size-4" aria-hidden />
              </Link>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

/* ── Edge: vertical badge, scroll progress line and numbered rail ─────── */

function EdgeRail({
  chapters,
  reduce,
}: {
  chapters: { id: ChapterId }[];
  reduce: boolean;
}) {
  const [active, setActive] = useState("wm-hero");
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    const ids = ["wm-hero", "wm-overview", ...chapters.map((c) => `wm-${c.id}`), "wm-fast-paths"];
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [chapters]);

  return (
    <div className="wm-edge-layer">
      <div className="wm-edge-stage">
        <span className="wm-badge" aria-hidden>
          {C.badge}
        </span>
        <span className="wm-edge-line" aria-hidden>
          <motion.span
            className="wm-edge-fill"
            style={reduce ? { transform: "scaleY(0)" } : { scaleY: scrollYProgress }}
          />
        </span>
        <nav aria-label={C.nav.railLabel}>
          <ol className="wm-edge">
            {chapters.map((chapter, index) => {
              const id = `wm-${chapter.id}`;
              const title = C.chapters[chapter.id].title;
              return (
                <li key={chapter.id}>
                  <button
                    type="button"
                    className="wm-edge-item"
                    data-active={active === id}
                    aria-label={title}
                    aria-current={active === id ? "true" : undefined}
                    onClick={() => scrollToId(id, reduce)}
                  >
                    <span className="wm-edge-no">{String(index + 1).padStart(2, "0")}</span>
                    <span className="wm-edge-label">{title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}

/* ── A numbered chapter: rule, title and body bound to scroll progress ── */

function ChapterSection({
  id,
  no,
  en,
  title,
  action,
  reduce,
  children,
}: {
  id: string;
  no: string;
  en: string;
  title: string;
  action?: ReactNode;
  reduce: boolean;
  children: ReactNode;
}) {
  return (
    <motion.section
      id={id}
      className="wm-chapter"
      aria-labelledby={id + "-title"}
      initial={reduce ? false : { opacity: 0.001, y: 48 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: false, amount: 0.18 }}
      transition={{ duration: 0.78, ease: easeOut }}
    >
      <header>
        <div className="wm-chapter-meta">
          <span className="wm-no">{no}</span>
          <span className="wm-rule-track" aria-hidden>
            <motion.span
              className="wm-rule"
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: false, amount: 0.65 }}
              transition={{ duration: 0.9, ease: easeOut }}
            />
          </span>
          <span className="wm-en">{en}</span>
        </div>
        <div className="wm-chapter-titlerow">
          <h2 id={id + "-title"} className="wm-chapter-title">{title}</h2>
          {action}
        </div>
      </header>
      <div className="wm-chapter-body">{children}</div>
    </motion.section>
  );
}

/* ── Shelves ──────────────────────────────────────────────────────────── */

/** A sideways shelf; mouse users can drag it, touch uses native scroll. */
function Shelf({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; startX: number; startScroll: number; moved: boolean } | null>(
    null,
  );
  const suppressClick = useRef(false);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      const active = drag.current;
      const el = ref.current;
      if (!active || !el || event.pointerId !== active.id) return;
      const delta = event.clientX - active.startX;
      if (!active.moved && Math.abs(delta) < 5) return;
      active.moved = true;
      el.scrollLeft = active.startScroll - delta;
      event.preventDefault();
    };
    const end = (event: PointerEvent) => {
      if (!drag.current || event.pointerId !== drag.current.id) return;
      suppressClick.current = drag.current.moved;
      drag.current = null;
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="wm-shelf no-scrollbar"
      onPointerDown={(event) => {
        suppressClick.current = false;
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        drag.current = {
          id: event.pointerId,
          startX: event.clientX,
          startScroll: event.currentTarget.scrollLeft,
          moved: false,
        };
      }}
      onClickCapture={(event) => {
        if (!suppressClick.current) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      {children}
    </div>
  );
}

function TrackShelf({ tracks }: { tracks: Track[] }) {
  const playTrack = usePlayer((state) => state.playTrack);
  return (
    <Shelf>
      {tracks.map((track) => (
        <div key={trackKey(track)} className="wm-tile">
          <button
            type="button"
            onClick={() => playTrack(track, tracks)}
            aria-label={`پخش ${track.name}`}
            className="wm-tile-art"
          >
            <TrackThumb track={track} className="size-full rounded-none" />
            <span className="wm-play">
              <Play className="size-4 fill-current" strokeWidth={0} />
            </span>
          </button>
          <div className="wm-tile-name">{track.name}</div>
          <div className="wm-tile-artist">{track.artist.join("، ")}</div>
        </div>
      ))}
    </Shelf>
  );
}
