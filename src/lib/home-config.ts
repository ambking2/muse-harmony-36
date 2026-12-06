/**
 * Everything editable on the home page lives here: copy, labels, accent
 * colours, reduced-motion text and the asset manifest. No component hard-codes
 * a phrase or a media URL.
 */

export type AssetKind = "procedural" | "image" | "video";

export type HomeAsset = {
  kind: AssetKind;
  /** Put a file from /public (or an imported asset URL) here to replace the
   *  procedural CSS-3D object. `null` keeps the built-in crystals and ring. */
  src: string | null;
  poster: string | null;
  alt: string;
};

/**
 * Stable asset slots. Today every slot is procedural (pure CSS 3D). To use
 * authored footage, set `kind` to "video" or "image" and fill `src`:
 * a video is scrubbed by scroll position; if it fails to load, the procedural
 * scene is shown instead.
 */
export const HOME_ASSETS: Record<
  "hero-scene" | "chapter-scene" | "ending-scene",
  HomeAsset
> = {
  "hero-scene": {
    kind: "procedural",
    src: null,
    poster: null,
    alt: "دو کریستال شیشه‌ای و یک حلقهٔ معلق که با اسکرول می‌چرخند و از هم باز و جمع می‌شوند.",
  },
  "chapter-scene": { kind: "procedural", src: null, poster: null, alt: "" },
  "ending-scene": { kind: "procedural", src: null, poster: null, alt: "" },
};

export const HOME_CONFIG = {
  brand: "muis",
  kicker: "MUSE HARMONY · YOUR SOUNDSPACE",
  badge: "SOUNDSPACE",

  title: {
    line1: ["موسیقی،"],
    line2: ["در", "جریان."],
  },

  heroCopy:
    "از پلی‌لیست‌های آماده تا کتابخانه‌ی شخصی و پخش آفلاین؛ صفحه اصلی مثل یک مسیر شنیدن طراحی شده تا سریع ادامه بدهی، کشف کنی و برگردی.",

  ctas: {
    primary: "کشف موسیقی",
    secondary: "کتابخانه‌ی من",
    overview: "دیدن نقشه‌ی صفحه",
  },

  nav: {
    overview: "نمای کلی",
    account: "حساب",
    scroll: "اسکرول کن",
    top: "بازگشت به بالا",
    railLabel: "بخش‌های صفحه اصلی",
  },

  overview: {
    en: "OVERVIEW",
    title: "نمای کلی",
    copy:
      "صفحه اصلی به‌جای چند کارت جدا، مثل یک روایت اسکرولی کار می‌کند: صحنه‌ی شیشه‌ای در پس‌زمینه حرکت می‌کند و هر بخش یکی از مسیرهای اصلی شنیدن را جلو می‌آورد.",
  },

  metrics: [
    { label: "پلی‌لیست", value: "۲۶" },
    { label: "حالت اصلی", value: "LISTEN" },
    { label: "تکرار روزانه", value: "REPEAT" },
  ],

  systemCards: [
    {
      no: "01",
      en: "LISTEN",
      title: "پخش فوری",
      body: "ادامه‌ی پخش و آخرین آهنگ‌ها نزدیک‌ترین بخش به شروع صفحه‌اند؛ بدون گشتن دوباره، صدا از همان‌جا ادامه پیدا می‌کند.",
    },
    {
      no: "02",
      en: "LIBRARY",
      title: "کتابخانه‌ی شما",
      body: "آهنگ‌ها، علاقه‌مندی‌ها، پلی‌لیست‌ها و حساب کاربر در یک مسیر جمع شده‌اند تا صفحه اصلی فقط ویترین نباشد.",
    },
    {
      no: "03",
      en: "OFFLINE",
      title: "پخش آفلاین",
      body: "میانبر دانلودها کنار مسیرهای اصلی قرار گرفته تا وقتی اینترنت همراهت نیست، موسیقی از جریان نیفتد.",
    },
    {
      no: "04",
      en: "PLAYLISTS",
      title: "۲۶ فضای شنیدن",
      body: "پلی‌لیست‌ها مثل ایستگاه‌های صوتی دیده می‌شوند؛ هرکدام یک حال‌وهوا، یک شروع سریع، یک مسیر تازه.",
    },
  ],

  genres: [
    "پاپ فارسی",
    "پاپ‌راک",
    "رپ فارسی",
    "هیپ‌هاپ",
    "سنتی ایران",
    "آرام",
    "انرژی روز",
    "شبانه",
  ],

  chapters: {
    resume: { en: "CONTINUE", title: "ادامه‌ی پخش" },
    recent: { en: "RECENT", title: "پخش‌های اخیر" },
    favorites: { en: "FAVORITES", title: "علاقه‌مندی‌ها" },
    playlists: { en: "PLAYLISTS", title: "پلی‌لیست‌ها" },
    library: { en: "LIBRARY", title: "کتابخانه" },
  },

  closing: {
    eyebrow: "FAST PATHS",
    title: "سه راه سریع برای برگشتن به جریان.",
    body: "اگر دنبال یک آهنگ خاصی، می‌خواهی حال‌وهوای محبوبت را ادامه بدهی یا آهنگی را تشخیص بدهی، از همین‌جا برو.",
    cards: [
      { title: "جستجو", body: "آهنگ، خواننده یا آلبوم را پیدا کن.", action: "باز کردن جستجو", to: "/explore" },
      { title: "علاقه‌مندی‌ها", body: "موسیقی‌هایی که نگه داشته‌ای را ادامه بده.", action: "دیدن علاقه‌مندی‌ها", to: "/favorites" },
      { title: "تشخیص آهنگ", body: "چند ثانیه صدا کافی است تا آهنگ را پیدا کنی.", action: "شروع تشخیص", to: "/recognize" },
    ],
  },

  units: { songs: "آهنگ", playlists: "پلی‌لیست" },

  ending: {
    title: "از همین‌جا ادامه بده.",
  },

  /** Shown only when the device asks for reduced motion. */
  reducedMotionNote: "حرکت‌ها طبق تنظیم دستگاه شما خاموش است؛ صحنه ثابت نمایش داده می‌شود.",

  accents: {
    lime: "#c7ff32",
    lavender: "hsl(255 70% 93%)",
    lavenderDark: "hsl(255 28% 25%)",
  },
} as const;
